import type { InsertNewsCard, NewsCategory } from "@shared/schema";

interface ParsedNewsCard {
  categoryId: string;
  categoryName: NewsCategory;
  headline: string;
  entity: string | null;
  summary: string | null;
  verdictQuestion: string | null;
  perspectivePro: string | null;
  perspectiveCon: string | null;
  communityComments: string[];
  discussionQuestions: string[];
  searchQuery: string | null;
  sources: Array<{ name: string; url: string }>;
  subQuestions: string[];
}

const CATEGORY_PREFIX_MAP: Record<string, NewsCategory> = {
  "SP": "SPORTS",
  "PO": "POLITICS",
  "GM": "GAME",
  "KP": "KPOP",
  "EN": "ENTERTAINMENT",
  "QS": "QUESTIONS"
};

const CATEGORY_NAME_MAP: Record<string, NewsCategory> = {
  "스포츠": "SPORTS",
  "SPORTS": "SPORTS",
  "정치": "POLITICS",
  "POLITICS": "POLITICS",
  "게임": "GAME",
  "GAME": "GAME",
  "KPOP": "KPOP",
  "케이팝": "KPOP",
  "엔터테인먼트": "ENTERTAINMENT",
  "ENTERTAINMENT": "ENTERTAINMENT",
  "연예": "ENTERTAINMENT",
  "질문": "QUESTIONS",
  "QUESTIONS": "QUESTIONS"
};

/**
 * 파일명에서 날짜를 추출하여 MMDD 형식으로 반환
 * 지원 형식: "2024-12-23", "2024.12.23", "2024_12_23", "20241223", "12-23", "12.23", "1223"
 */
function extractDateFromFilename(filename: string): string | null {
  // YYYY-MM-DD, YYYY.MM.DD, YYYY_MM_DD 또는 YYYYMMDD 형식
  const fullDateMatch = filename.match(/(\d{4})[-._]?(\d{2})[-._]?(\d{2})/);
  if (fullDateMatch) {
    return `${fullDateMatch[2]}${fullDateMatch[3]}`; // MMDD
  }
  
  // MM-DD, MM.DD 또는 MMDD 형식 (4자리)
  const shortDateMatch = filename.match(/(?:^|[^0-9])(\d{2})[-._]?(\d{2})(?:[^0-9]|$)/);
  if (shortDateMatch) {
    return `${shortDateMatch[1]}${shortDateMatch[2]}`; // MMDD
  }
  
  return null;
}

export function parseNewsMarkdown(content: string, defaultCategory: NewsCategory = "SPORTS", filename?: string): ParsedNewsCard[] {
  const cards: ParsedNewsCard[] = [];
  
  // 파일명에서 날짜 추출
  const datePrefix = filename ? extractDateFromFilename(filename) : null;
  
  const cardBlocks = content.split(/^###\s+/gm).filter(block => block.trim());
  
  for (const block of cardBlocks) {
    const card = parseCardBlock(block, defaultCategory, datePrefix);
    if (card) {
      cards.push(card);
    }
  }
  
  return cards;
}

function parseCardBlock(block: string, defaultCategory: NewsCategory, datePrefix?: string | null): ParsedNewsCard | null {
  const lines = block.split('\n');
  
  let categoryId = "";
  let categoryName: NewsCategory = defaultCategory;
  let headline = "";
  let entity: string | null = null;
  let summary: string | null = null;
  let verdictQuestion: string | null = null;
  let perspectivePro: string | null = null;
  let perspectiveCon: string | null = null;
  let communityComments: string[] = [];
  let discussionQuestions: string[] = [];
  let searchQuery: string | null = null;
  let sources: Array<{ name: string; url: string }> = [];
  
  // 헤더에서 ID 추출 (한국어: [스포츠 / SP-001], 영어: [SPORTS / SP-001])
  const headerMatch = lines[0].match(/\[(스포츠|정치|게임|KPOP|케이팝|엔터테인먼트|연예|질문|SPORTS|POLITICS|GAME|ENTERTAINMENT|QUESTIONS)\s*\/\s*([A-Z]{2})-(\d{3})\]/i);
  if (headerMatch) {
    const catName = headerMatch[1].toUpperCase();
    const prefix = headerMatch[2].toUpperCase();
    const num = headerMatch[3];
    // 날짜가 있으면 PREFIX-MMDD-NNN 형식, 없으면 PREFIX-NNN 형식
    categoryId = datePrefix ? `${prefix}-${datePrefix}-${num}` : `${prefix}-${num}`;
    categoryName = CATEGORY_NAME_MAP[catName] || CATEGORY_NAME_MAP[headerMatch[1]] || defaultCategory;
  } else {
    const idMatch = lines[0].match(/([A-Z]{2})-(\d{3})/);
    if (idMatch) {
      const prefix = idMatch[1].toUpperCase();
      const num = idMatch[2];
      // 날짜가 있으면 PREFIX-MMDD-NNN 형식, 없으면 PREFIX-NNN 형식
      categoryId = datePrefix ? `${prefix}-${datePrefix}-${num}` : `${prefix}-${num}`;
      categoryName = CATEGORY_PREFIX_MAP[prefix] || defaultCategory;
    }
  }
  
  if (!categoryId) {
    return null;
  }
  
  const fullText = block;
  
  // Headline (한국어: 헤드라인, 영어: Headline)
  // 🎯 Fix: 같은 줄에서 다음 필드(**Target 또는 **대상)가 시작되기 전까지 캡처
  const headlineMatch = fullText.match(/\*\*(헤드라인|Headline):\*\*\s*(.+?)(?=\s*\*\*(Target|대상)|$)/s);
  if (headlineMatch) {
    headline = cleanText(headlineMatch[2]);
  }
  
  // Entity (한국어: 대상_엔티티, 영어: Target_Entity)
  // 🎯 Fix: \_도 매칭, 다음 필드(**News 또는 **뉴스)까지 캡처
  const entityMatch = fullText.match(/\*\*(대상[_\\\s]*엔티티|Target[_\\\s]*Entity):\*\*\s*(.+?)(?=\s*\*\*(News|뉴스)|$)/s);
  if (entityMatch) {
    entity = cleanText(entityMatch[2]);
  }
  
  // Summary (한국어: 뉴스_요약, 영어: News_Summary)
  // 🎯 Fix: \_도 매칭, 다음 필드(**Verdict 또는 **Opposing)까지 캡처
  const summaryMatch = fullText.match(/\*\*(뉴스[_\\\s]*요약|News[_\\\s]*Summary):\*\*\s*(.+?)(?=\s*\*\*(Verdict|Opposing|대립)|$)/s);
  if (summaryMatch) {
    summary = cleanText(summaryMatch[2]);
  }
  
  // Verdict Question (한국어: Verdict_질문, 영어: Verdict_Question)
  // 🎯 Fix: \_도 매칭, 다음 필드(**Opposing)까지 캡처
  const verdictMatch = fullText.match(/\*\*Verdict[_\\\s]*(질문|Question):\*\*\s*(.+?)(?=\s*\*\*(Opposing|대립)|$)/s);
  if (verdictMatch) {
    verdictQuestion = cleanText(verdictMatch[2]);
  }
  
  // Perspectives (한국어: 대립하는_두_관점, 영어: Opposing_Perspectives)
  // 🎯 Fix: \_도 매칭
  const perspectivesMatch = fullText.match(/\*\*(대립하는[_\\\s]*두[_\\\s]*관점|Opposing[_\\\s]*Perspectives):\*\*\s*([\s\S]+?)(?=\n\*\*커뮤니티|\*\*Community|\*\*SUMMON|$)/);
  if (perspectivesMatch) {
    const perspectivesBlock = perspectivesMatch[2];
    
    // PRO perspective (한국어: 관점 A, 영어: Perspective A)
    const proMatch = perspectivesBlock.match(/(관점\s*A|Perspective\s*A)\s*\([Pp][Rr][Oo]\):\*?\*?\s*(.+?)(?=\n\s*\*\s*\*\*(관점|Perspective)|$)/s);
    if (proMatch) {
      perspectivePro = cleanText(proMatch[2]);
    }
    
    // CON perspective (한국어: 관점 B, 영어: Perspective B)
    const conMatch = perspectivesBlock.match(/(관점\s*B|Perspective\s*B)\s*\([Cc][Oo][Nn]\):\*?\*?\s*(.+?)(?=\n\*\*|$)/s);
    if (conMatch) {
      perspectiveCon = cleanText(conMatch[2]);
    }
  }
  
  // Comments (한국어: 커뮤니티_베스트_댓글, 영어: Community_Best_Comments)
  // 🎯 Fix: `(10):**` 형식 지원
  const commentsMatch = fullText.match(/\*\*(커뮤니티[_\\\s]*베스트[_\\\s]*댓글|Community[_\\\s]*Best[_\\\s]*Comments)[^:]*:\*\*\s*([\s\S]+?)(?=\n\*\*SUMMON|\n\*\*구글|\n\*\*[Gg]oogle|$)/);
  if (commentsMatch) {
    const commentsBlock = commentsMatch[2];
    const commentLines = commentsBlock.match(/\d+\.\s*"([^"]+)"/g);
    if (commentLines) {
      communityComments = commentLines.map(line => {
        const match = line.match(/"([^"]+)"/);
        return match ? match[1] : "";
      }).filter(Boolean);
    }
  }
  
  // Discussion Questions (한국어: SUMMON_추천_토론_질문, 영어: SUMMON_Recommended_Discussion_Questions)
  // 🎯 Fix: 빈 줄 허용 + 개별 질문 추출 개선
  const questionsMatch = fullText.match(/\*\*SUMMON[_\\\s]*(추천[_\\\s]*토론[_\\\s]*질문|Recommended[_\\\s]*Discussion[_\\\s]*Questions)[^:]*:\*\*\s*([\s\S]+?)(?=\n\s*\*\*[Gg]oogle|\n\s*\*\*구글|$)/);
  if (questionsMatch) {
    const questionsBlock = questionsMatch[2];
    // 🎯 개선: 각 줄에서 "숫자. 내용" 패턴을 직접 매칭
    const lines = questionsBlock.split('\n');
    discussionQuestions = lines
      .map(line => {
        const match = line.match(/^\s*\d+\.\s*"?(.+?)"?\s*$/);
        return match ? match[1].trim() : null;
      })
      .filter((q): q is string => q !== null && q.length > 0);
  }
  
  // Search Query (한국어: 구글_서치_쿼리, 영어: Google_Search_Query)
  // 🎯 Fix: \_도 매칭
  const searchQueryMatch = fullText.match(/\*\*(구글[_\\\s]*서치[_\\\s]*쿼리|Google[_\\\s]*Search[_\\\s]*Query):\*\*\s*"?(.+?)"?(?=\n\*\*|$)/s);
  if (searchQueryMatch) {
    searchQuery = cleanText(searchQueryMatch[2]);
  }
  
  // Sources (한국어: 출처_및_관련_뉴스, 영어: Sources_and_Related_News)
  // 🎯 Fix: 빈 줄 허용 - lookahead에 \s* 추가
  const sourcesMatch = fullText.match(/\*\*(출처[_\\\s]*및[_\\\s]*관련[_\\\s]*뉴스|Sources[_\\\s]*and[_\\\s]*Related[_\\\s]*News)[^:]*:\*\*\s*([\s\S]+?)(?=\n\s*---|\n\s*###|$)/);
  if (sourcesMatch) {
    const sourcesBlock = sourcesMatch[2];
    const sourceLines = sourcesBlock.match(/\d+\.\s*\[([^\]]+)\][^\[]*\|\s*\[?(https?:\/\/[^\s\]\)]+)/g);
    if (sourceLines) {
      sources = sourceLines.map(line => {
        const nameMatch = line.match(/\[([^\]]+)\]/);
        const urlMatch = line.match(/\|\s*\[?(https?:\/\/[^\s\]\)]+)/);
        return {
          name: nameMatch ? nameMatch[1] : "",
          url: urlMatch ? urlMatch[1] : ""
        };
      }).filter(s => s.name && s.url);
    }
  }
  
  if (!headline) {
    return null;
  }
  
  return {
    categoryId,
    categoryName,
    headline,
    entity,
    summary,
    verdictQuestion,
    perspectivePro,
    perspectiveCon,
    communityComments,
    discussionQuestions,
    searchQuery,
    sources,
    subQuestions: discussionQuestions // 🎯 일반 뉴스도 DB 질문으로 인식되도록 복사
  };
}

function cleanText(text: string): string {
  return text
    .replace(/\s+/g, ' ')
    .replace(/^\s*\*\s*/g, '')
    .replace(/\s*\*\s*$/g, '')
    .trim();
}

export function convertToInsertNewsCard(parsed: ParsedNewsCard): InsertNewsCard {
  return {
    categoryId: parsed.categoryId,
    categoryName: parsed.categoryName,
    headline: parsed.headline,
    entity: parsed.entity,
    summary: parsed.summary,
    verdictQuestion: parsed.verdictQuestion,
    perspectivePro: parsed.perspectivePro,
    perspectiveCon: parsed.perspectiveCon,
    communityComments: parsed.communityComments,
    discussionQuestions: parsed.discussionQuestions,
    searchQuery: parsed.searchQuery,
    sources: parsed.sources,
    subQuestions: parsed.subQuestions
  };
}

/**
 * QUESTIONS 카테고리 전용 파서
 * Parent Question 형식의 마크다운을 파싱하여 상위 질문과 10개 하위 질문을 추출
 * 
 * 형식:
 * Parent Question 1: [상위 질문]
 * 
 * 1. [하위 질문 1]
 * 2. [하위 질문 2]
 * ...
 * 10. [하위 질문 10]
 */
export function parseQuestionsMarkdown(content: string, filename?: string): ParsedNewsCard[] {
  const cards: ParsedNewsCard[] = [];
  
  // 파일명에서 날짜 추출
  const datePrefix = filename ? extractDateFromFilename(filename) : null;
  
  // Parent Question 패턴으로 분리
  const parentPattern = /Parent Question\s*(\d+):\s*(.+?)(?=\nParent Question|\n*$)/gs;
  let match;
  let questionIndex = 1;
  
  while ((match = parentPattern.exec(content)) !== null) {
    const parentNumber = match[1];
    const fullBlock = match[2].trim();
    
    // 첫 줄이 상위 질문, 나머지가 하위 질문들
    const lines = fullBlock.split('\n');
    const parentQuestion = lines[0].trim();
    
    // 하위 질문 추출 (1. ~ 10. 형식)
    const subQuestions: string[] = [];
    const subQuestionPattern = /^\d+\.\s*(.+?)(?:\s{2,})?$/gm;
    let subMatch;
    
    for (const line of lines.slice(1)) {
      const trimmedLine = line.trim();
      if (/^\d+\.\s+/.test(trimmedLine)) {
        const questionText = trimmedLine.replace(/^\d+\.\s+/, '').trim();
        if (questionText) {
          subQuestions.push(questionText);
        }
      }
    }
    
    // 카테고리 ID 생성: 날짜가 있으면 QS-MMDD-NNN, 없으면 QS-NNN
    const numStr = String(questionIndex).padStart(3, '0');
    const categoryId = datePrefix ? `QS-${datePrefix}-${numStr}` : `QS-${numStr}`;
    
    cards.push({
      categoryId,
      categoryName: "QUESTIONS",
      headline: parentQuestion,
      entity: null,
      summary: null,
      verdictQuestion: parentQuestion, // 상위 질문을 verdictQuestion으로도 사용
      perspectivePro: null,
      perspectiveCon: null,
      communityComments: [],
      discussionQuestions: subQuestions.slice(0, 10), // 기존 필드에도 저장
      searchQuery: null,
      sources: [],
      subQuestions: subQuestions.slice(0, 10) // 새 필드에 저장
    });
    
    questionIndex++;
  }
  
  return cards;
}
