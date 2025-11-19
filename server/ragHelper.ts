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
    
    // 📚 Step 3: RAG (문서 검색) - 항상 먼저 시도
    // "rag" 전략: RAG만 시도, 실패하면 Web fallback
    // "web" 전략: RAG 시도 후 품질 무관하게 항상 Google Search 실행
    let ragContextData = '';
    let webContextData = '';
    let ragQuality: 'high' | 'low' | 'none' = 'none';
    const ragStartTime = Date.now();
    
    console.log(`[🎯 Waterfall] ${agentName}: ${strategy} 전략 - RAG 문서 검색 먼저 시도`);
    
    // RAG 검색 시도
    const chunks = await searchDocumentChunks(agentId, question, 5);
    const ragDuration = Date.now() - ragStartTime;
    
    if (chunks.length > 0 && chunks[0].score) {
      const topScore = chunks[0].score;
      const QUALITY_THRESHOLD = 3.0; // 10점 만점 기준
      
      console.log(`[📚 RAG] 최고 점수: ${topScore.toFixed(2)}/10.0 (${ragDuration}ms)`);
      
      if (topScore >= QUALITY_THRESHOLD) {
        // RAG 품질이 충분함
        console.log(`[✅ RAG] 품질 충분 (${topScore.toFixed(2)} >= ${QUALITY_THRESHOLD})`);
        ragQuality = 'high';
        
        const contextParts = [
          '다음은 업로드된 문서에서 관련 정보입니다:',
          '',
          ...chunks.map((chunk: any, index: number) => {
            return `[문서 ${index + 1}] (점수: ${chunk.score?.toFixed(2) || 'N/A'})\n${chunk.content}\n`;
          }),
          ''
        ];
        
        ragContextData = contextParts.join('\n');
      } else {
        // RAG 품질이 낮음 - Web 전략에서는 Google Search를 위해 비워둠
        console.log(`[⚠️ RAG] 품질 부족 (${topScore.toFixed(2)} < ${QUALITY_THRESHOLD}) - ragContextData 비움`);
        ragQuality = 'low';
        ragContextData = ''; // Web search가 실행되도록 비워둠
      }
    } else {
      console.log(`[⚠️ RAG] 관련 문서 없음 (${ragDuration}ms)`);
      ragQuality = 'none';
    }
    
    // 🌐 Step 4: Web Search (Google)
    // 하이브리드 규칙:
    // - CallNAsk: dual source (항상 RAG + Web 실행, internal 제외)
    // - 일반 에이전트: sequential fallback (RAG 실패 시에만 Web)
    const isCallNAsk = agentCategory === 'CallNAsk';
    const shouldRunWebSearch = isCallNAsk 
      ? strategy !== 'internal'  // CallNAsk: internal 아니면 항상 Web 실행
      : (strategy === 'web' || (strategy === 'rag' && ragQuality !== 'high'));  // 일반: sequential fallback
    
    const webStartTime = Date.now();
    let webDuration = 0;
    let webExecuted = false;
    
    if (shouldRunWebSearch) {
      webExecuted = true;
      const reason = isCallNAsk
        ? `CallNAsk Dual Source - Google Search 강제 실행 (strategy: ${strategy}, RAG: ${ragQuality})`
        : strategy === 'web'
          ? `Web 전략 - Google Search 실행 (RAG: ${ragQuality})`
          : `RAG ${ragQuality} - Google Search fallback`;
      console.log(`[🎯 Waterfall] ${agentName}: ${reason}`);
      
      try {
        const searchResults = await searchWithCache(agentId, question, '');
        webDuration = Date.now() - webStartTime;
        
        if (searchResults && searchResults.length > 0) {
          console.log(`[🌐 Google Search] ${searchResults.length}개 결과 발견 (${webDuration}ms)`);
          
          const webContextParts = [
            '다음은 구글 검색 결과입니다:',
            '',
            ...searchResults.slice(0, 3).map((result, index: number) => {
              return `[검색 결과 ${index + 1}]\n제목: ${result.title}\n내용: ${result.snippet}\n출처: ${result.url}\n`;
            }),
            ''
          ];
          
          webContextData = webContextParts.join('\n');
        } else {
          console.log(`[⚠️ Google Search] 검색 결과 없음 (${webDuration}ms)`);
        }
      } catch (error) {
        webDuration = Date.now() - webStartTime;
        console.error(`[❌ Google Search Error] (${webDuration}ms)`, error);
      }
    }
    
    // 📊 Step 5: 성능 모니터링 (구조화된 메트릭)
    const totalDuration = ragDuration + webDuration;
    const hasRAG = ragQuality === 'high';
    const hasWeb = webContextData.length > 0;
    const metrics = {
      agentCategory,
      isCallNAsk,
      strategy,
      ragQuality,
      ragDuration,
      webDuration,
      totalDuration,
      ragSuccess: hasRAG,
      webExecuted,
      webSuccess: hasWeb,
      dualSource: hasRAG && hasWeb,
      dualSourceEnforced: isCallNAsk && strategy !== 'internal',
      hasContext: hasRAG || hasWeb,
      complianceIssue: (isCallNAsk && strategy !== 'internal' && !webExecuted) ? 'CALLNASK_WEB_SKIPPED' : null
    };
    console.log(`[⏱️ Waterfall Metrics]`, JSON.stringify(metrics));
    
    // Step 6: 최종 컨텍스트 결합 (품질 기반 태그)
    let finalContext = '';
    
    if (ragQuality === 'high' && webContextData) {
      // RAG(고품질) + Web 모두 있음 (web 전략인 경우)
      finalContext = `${ragContextData}\n${webContextData}⚠️ 위 문서 정보(신뢰도: 높음)와 최신 검색 결과를 모두 참고하여 답변해주세요.`;
    } else if (ragQuality === 'high') {
      // RAG만 있음 (high quality)
      finalContext = `${ragContextData}⚠️ 위 정보(신뢰도: 높음)를 참고하여 답변해주세요.`;
    } else if (webContextData) {
      // Web만 있음 (RAG 품질 낮음 또는 없음)
      const qualityNote = ragQuality === 'low' 
        ? '⚠️ 문서 정보의 신뢰도가 낮아 최신 검색 결과만 사용합니다.' 
        : '⚠️ 관련 문서가 없어 최신 검색 결과만 사용합니다.';
      finalContext = `${qualityNote}\n\n${webContextData}위 최신 정보를 참고하여 답변해주세요.`;
    }
    
    // 최종 프롬프트 생성
    if (finalContext) {
      return { 
        prompt: `${existingPrompt}\n\n${finalContext}`, 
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

