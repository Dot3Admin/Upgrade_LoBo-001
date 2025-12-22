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
  "정치": "POLITICS",
  "게임": "GAME",
  "KPOP": "KPOP",
  "케이팝": "KPOP",
  "엔터테인먼트": "ENTERTAINMENT",
  "연예": "ENTERTAINMENT",
  "질문": "QUESTIONS"
};

export function parseNewsMarkdown(content: string, defaultCategory: NewsCategory = "SPORTS"): ParsedNewsCard[] {
  const cards: ParsedNewsCard[] = [];
  
  const cardBlocks = content.split(/^###\s+/gm).filter(block => block.trim());
  
  for (const block of cardBlocks) {
    const card = parseCardBlock(block, defaultCategory);
    if (card) {
      cards.push(card);
    }
  }
  
  return cards;
}

function parseCardBlock(block: string, defaultCategory: NewsCategory): ParsedNewsCard | null {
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
  
  const headerMatch = lines[0].match(/\[(스포츠|정치|게임|KPOP|케이팝|엔터테인먼트|연예|질문)\s*\/\s*([A-Z]{2}-\d{3})\]/i);
  if (headerMatch) {
    const catName = headerMatch[1];
    categoryId = headerMatch[2];
    categoryName = CATEGORY_NAME_MAP[catName] || defaultCategory;
  } else {
    const idMatch = lines[0].match(/([A-Z]{2})-(\d{3})/);
    if (idMatch) {
      categoryId = `${idMatch[1]}-${idMatch[2]}`;
      categoryName = CATEGORY_PREFIX_MAP[idMatch[1]] || defaultCategory;
    }
  }
  
  if (!categoryId) {
    return null;
  }
  
  const fullText = block;
  
  const headlineMatch = fullText.match(/\*\*헤드라인:\*\*\s*(.+?)(?=\n\*|\n\n|$)/s);
  if (headlineMatch) {
    headline = cleanText(headlineMatch[1]);
  }
  
  const entityMatch = fullText.match(/\*\*대상[_\s]*엔티티:\*\*\s*(.+?)(?=\n\*|\n\n|$)/s);
  if (entityMatch) {
    entity = cleanText(entityMatch[1]);
  }
  
  const summaryMatch = fullText.match(/\*\*뉴스[_\s]*요약:\*\*\s*(.+?)(?=\n\*\*|$)/s);
  if (summaryMatch) {
    summary = cleanText(summaryMatch[1]);
  }
  
  const verdictMatch = fullText.match(/\*\*Verdict[_\s]*질문:\*\*\s*(.+?)(?=\n\*\*|$)/s);
  if (verdictMatch) {
    verdictQuestion = cleanText(verdictMatch[1]);
  }
  
  const perspectivesMatch = fullText.match(/\*\*대립하는[_\s]*두[_\s]*관점:\*\*\s*([\s\S]+?)(?=\n\*\*커뮤니티|\*\*SUMMON|$)/);
  if (perspectivesMatch) {
    const perspectivesBlock = perspectivesMatch[1];
    
    const proMatch = perspectivesBlock.match(/관점\s*A\s*\([Pp][Rr][Oo]\):\*?\*?\s*(.+?)(?=\n\s*\d+\.\s*\*\*관점|$)/s);
    if (proMatch) {
      perspectivePro = cleanText(proMatch[1]);
    }
    
    const conMatch = perspectivesBlock.match(/관점\s*B\s*\([Cc][Oo][Nn]\):\*?\*?\s*(.+?)(?=\n\*\*|$)/s);
    if (conMatch) {
      perspectiveCon = cleanText(conMatch[1]);
    }
  }
  
  const commentsMatch = fullText.match(/\*\*커뮤니티[_\s]*베스트[_\s]*댓글.*?\*\*\s*([\s\S]+?)(?=\n\*\*SUMMON|\*\*구글|$)/);
  if (commentsMatch) {
    const commentsBlock = commentsMatch[1];
    const commentLines = commentsBlock.match(/\d+\.\s*"([^"]+)"/g);
    if (commentLines) {
      communityComments = commentLines.map(line => {
        const match = line.match(/"([^"]+)"/);
        return match ? match[1] : "";
      }).filter(Boolean);
    }
  }
  
  const questionsMatch = fullText.match(/\*\*SUMMON[_\s]*추천[_\s]*토론[_\s]*질문.*?\*\*\s*([\s\S]+?)(?=\n\*\*구글|$)/);
  if (questionsMatch) {
    const questionsBlock = questionsMatch[1];
    const questionLines = questionsBlock.match(/\d+\.\s*(.+?)(?=\n\s*\d+\.|\n\*\*|$)/gs);
    if (questionLines) {
      discussionQuestions = questionLines.map(line => {
        return cleanText(line.replace(/^\d+\.\s*/, ""));
      }).filter(Boolean);
    }
  }
  
  const searchQueryMatch = fullText.match(/\*\*구글[_\s]*서치[_\s]*쿼리:\*\*\s*(.+?)(?=\n\*\*|$)/s);
  if (searchQueryMatch) {
    searchQuery = cleanText(searchQueryMatch[1]);
  }
  
  const sourcesMatch = fullText.match(/\*\*출처[_\s]*및[_\s]*관련[_\s]*뉴스.*?\*\*\s*([\s\S]+?)(?=\n---|\n###|$)/);
  if (sourcesMatch) {
    const sourcesBlock = sourcesMatch[1];
    const sourceLines = sourcesBlock.match(/\d+\.\s*\[([^\]]+)\]\s*[^|]*\|\s*\[?([^\s\]]+)/g);
    if (sourceLines) {
      sources = sourceLines.map(line => {
        const nameMatch = line.match(/\[([^\]]+)\]/);
        const urlMatch = line.match(/\|\s*\[?(https?:\/\/[^\s\]]+)/);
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
    sources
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
    sources: parsed.sources
  };
}
