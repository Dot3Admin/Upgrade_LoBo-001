import { searchDocumentChunks } from './documentProcessor';
import { determineSearchStrategy } from './gemini';
import { searchWithCache } from './search/searchClient';

/**
 * 🎯 3단 폭포수(Waterfall) RAG 시스템
 * Internal (기본 지식) → RAG (문서 검색) → Web (구글 검색)
 * 
 * @returns { prompt: string, hasContext: boolean } - 향상된 프롬프트 + 검색 결과 존재 여부
 */
export async function enhancePromptWithRAG(
  agentId: number,
  question: string,
  existingPrompt: string,
  agentName: string = '',
  agentDescription: string = '',
  agentCategory?: string | null
): Promise<{ prompt: string, hasContext: boolean }> {
  try {
    // 🎯 Step 1: Knowledge Router - 검색 전략 결정
    let strategy: "internal" | "rag" | "web" = "rag"; // 기본값
    
    // CallNAsk 캐릭터는 항상 Knowledge Router를 통해 전략 결정
    if (agentCategory === 'CallNAsk' && agentName && agentDescription) {
      strategy = await determineSearchStrategy(question, agentName, agentDescription);
    } else {
      // 일반 캐릭터는 RAG 검색 우선
      console.log(`[🎯 Waterfall] ${agentName || 'Agent'}: 일반 캐릭터 - RAG 전략 사용`);
    }
    
    // 🚀 Step 2: Internal (기본 지식) - 검색 없이 바로 답변
    if (strategy === 'internal') {
      console.log(`[🎯 Waterfall] ${agentName}: Internal 전략 - 검색 없이 기본 지식으로 답변`);
      return { prompt: existingPrompt, hasContext: true }; // Internal은 LLM 기본 지식 사용
    }
    
    // 🌐 Step 3: Web (구글 검색) - 최신 정보 우선
    // Knowledge Router가 "web"을 선택했다면 RAG를 건너뛰고 바로 Google Search 사용
    let contextData = '';
    
    if (strategy === 'web') {
      console.log(`[🎯 Waterfall] ${agentName}: Web 전략 선택 - 캐시 우선 검색 실행`);
      
      try {
        const searchResults = await searchWithCache(agentId, question, '');
        
        if (searchResults && searchResults.length > 0) {
          console.log(`[🌐 Google Search] ${searchResults.length}개 결과 발견`);
          
          const webContextParts = [
            '다음은 구글 검색 결과입니다:',
            '',
            ...searchResults.slice(0, 3).map((result, index: number) => {
              return `[검색 결과 ${index + 1}]\n제목: ${result.title}\n내용: ${result.snippet}\n출처: ${result.url}\n`;
            }),
            '위 최신 정보를 참고하여 답변해주세요.'
          ];
          
          contextData = webContextParts.join('\n');
        } else {
          console.log(`[⚠️ Google Search] 검색 결과 없음`);
        }
      } catch (error) {
        console.error('[❌ Google Search Error]', error);
      }
    }
    
    // 📚 Step 4: RAG (문서 검색) - "rag" 전략인 경우에만 실행
    if (strategy === 'rag' && !contextData) {
      console.log(`[🎯 Waterfall] ${agentName}: RAG 전략 - 문서 검색 실행`);
      
      const chunks = await searchDocumentChunks(agentId, question, 5);
      
      if (chunks.length > 0 && chunks[0].score) {
        const topScore = chunks[0].score;
        const QUALITY_THRESHOLD = 3.0; // 10점 만점 기준
        
        console.log(`[📚 RAG] 최고 점수: ${topScore.toFixed(2)}/10.0`);
        
        if (topScore >= QUALITY_THRESHOLD) {
          // RAG 품질이 충분함
          console.log(`[✅ RAG] 품질 충분 (${topScore.toFixed(2)} >= ${QUALITY_THRESHOLD}) - RAG 정보 사용`);
          
          const contextParts = [
            '다음은 업로드된 문서에서 관련 정보입니다:',
            '',
            ...chunks.map((chunk: any, index: number) => {
              return `[문서 ${index + 1}] (점수: ${chunk.score?.toFixed(2) || 'N/A'})\n${chunk.content}\n`;
            }),
            '위 정보를 참고하여 답변해주세요.'
          ];
          
          contextData = contextParts.join('\n');
        } else {
          // RAG 품질이 낮음 → Web으로 fallback
          console.log(`[⚠️ RAG] 품질 부족 (${topScore.toFixed(2)} < ${QUALITY_THRESHOLD}) - 캐시 우선 검색으로 전환`);
          
          try {
            const searchResults = await searchWithCache(agentId, question, '');
            
            if (searchResults && searchResults.length > 0) {
              console.log(`[🌐 Google Search Fallback] ${searchResults.length}개 결과 발견`);
              
              const webContextParts = [
                '다음은 구글 검색 결과입니다:',
                '',
                ...searchResults.slice(0, 3).map((result, index: number) => {
                  return `[검색 결과 ${index + 1}]\n제목: ${result.title}\n내용: ${result.snippet}\n출처: ${result.url}\n`;
                }),
                '위 최신 정보를 참고하여 답변해주세요.'
              ];
              
              contextData = webContextParts.join('\n');
            }
          } catch (error) {
            console.error('[❌ Google Search Fallback Error]', error);
          }
        }
      } else {
        // RAG 결과 없음 → Web으로 fallback
        console.log(`[⚠️ RAG] 관련 문서 없음 - 캐시 우선 검색으로 전환`);
        
        try {
          const searchResults = await searchWithCache(agentId, question, '');
          
          if (searchResults && searchResults.length > 0) {
            console.log(`[🌐 Google Search Fallback] ${searchResults.length}개 결과 발견`);
            
            const webContextParts = [
              '다음은 구글 검색 결과입니다:',
              '',
              ...searchResults.slice(0, 3).map((result, index: number) => {
                return `[검색 결과 ${index + 1}]\n제목: ${result.title}\n내용: ${result.snippet}\n출처: ${result.url}\n`;
              }),
              '위 최신 정보를 참고하여 답변해주세요.'
            ];
            
            contextData = webContextParts.join('\n');
          }
        } catch (error) {
          console.error('[❌ Google Search Fallback Error]', error);
        }
      }
    }
    
    // 최종 프롬프트 생성
    if (contextData) {
      return { 
        prompt: `${existingPrompt}\n\n${contextData}`, 
        hasContext: true 
      };
    }
    
    // 검색 결과 없음
    console.log(`[⚠️ Waterfall] ${agentName}: 검색 결과 없음 - 컨텍스트 없이 반환`);
    return { 
      prompt: existingPrompt, 
      hasContext: false 
    };
    
  } catch (error) {
    console.error('[❌ Waterfall System Error]', error);
    return { 
      prompt: existingPrompt, 
      hasContext: false 
    };
  }
}

/**
 * Legacy function - 하위 호환성 유지
 */
export async function getRAGContext(agentId: number, question: string): Promise<string> {
  try {
    const chunks = await searchDocumentChunks(agentId, question, 5);
    
    if (chunks.length === 0) {
      return '';
    }
    
    const contextParts = [
      '다음은 업로드된 문서에서 관련 정보입니다:',
      '',
      ...chunks.map((chunk: any, index: number) => {
        return `[문서 ${index + 1}]\n${chunk.content}\n`;
      }),
      '위 정보를 참고하여 답변해주세요.'
    ];
    
    return contextParts.join('\n');
    
  } catch (error) {
    console.error('[RAG] Error retrieving context:', error);
    return '';
  }
}
