import { randomUUID } from 'crypto';

const TRACE_BUFFER_SIZE = 5;
const SNIPPET_LEN = 200;
const KEYWORD_CONTEXT_WINDOW = 80;

const KEYWORDS = ['나', '주인공', '화자', '1인칭', '윤용기'];

const MASK_PATTERNS: Array<{ pattern: RegExp; replacement: string }> = [
  { pattern: /(?:sk-|AIza|gsk_|xai-)[A-Za-z0-9_-]{20,}/g, replacement: '[API_KEY_MASKED]' },
  { pattern: /Bearer\s+[A-Za-z0-9._-]{20,}/gi, replacement: 'Bearer [TOKEN_MASKED]' },
  { pattern: /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g, replacement: '[EMAIL_MASKED]' },
  { pattern: /(\+?\d{1,3}[-.\s]?)?\(?\d{2,4}\)?[-.\s]?\d{3,4}[-.\s]?\d{3,4}/g, replacement: '[PHONE_MASKED]' },
  { pattern: /(?:session|token|cookie|auth)[=:]\s*[A-Za-z0-9._-]{10,}/gi, replacement: '[SESSION_MASKED]' },
];

export interface PromptTraceEntry {
  traceId: string;
  timestamp: string;
  routeName: string;
  inputSummary: {
    characters: string[];
    hasSelfInsert: boolean;
    selfInsertChar?: string;
    genre?: string;
    fanficOptions?: Record<string, any>;
    languageCode?: string;
    userProfileFields?: string[];
  };
  messages: Array<{
    role: string;
    length: number;
    headSnippet: string;
    tailSnippet: string;
  }>;
  keywordContexts: Array<{
    keyword: string;
    occurrences: Array<{
      position: number;
      context: string;
    }>;
  }>;
  promptTotalLength: number;
}

const traceBuffer: PromptTraceEntry[] = [];

function isEnabled(): boolean {
  return process.env.PROMPT_TRACE === '1';
}

function maskSensitive(text: string): string {
  let masked = text;
  for (const { pattern, replacement } of MASK_PATTERNS) {
    masked = masked.replace(pattern, replacement);
  }
  return masked;
}

function extractSnippets(text: string): { head: string; tail: string } {
  const masked = maskSensitive(text);
  const head = masked.substring(0, SNIPPET_LEN);
  const tail = masked.length > SNIPPET_LEN * 2
    ? masked.substring(masked.length - SNIPPET_LEN)
    : masked.substring(SNIPPET_LEN);
  return { head, tail };
}

function extractKeywordContexts(fullText: string): PromptTraceEntry['keywordContexts'] {
  const masked = maskSensitive(fullText);
  const results: PromptTraceEntry['keywordContexts'] = [];

  for (const keyword of KEYWORDS) {
    const occurrences: Array<{ position: number; context: string }> = [];
    let searchFrom = 0;

    while (true) {
      const idx = masked.indexOf(keyword, searchFrom);
      if (idx === -1) break;

      const start = Math.max(0, idx - KEYWORD_CONTEXT_WINDOW);
      const end = Math.min(masked.length, idx + keyword.length + KEYWORD_CONTEXT_WINDOW);
      const context = masked.substring(start, end);

      occurrences.push({ position: idx, context });
      searchFrom = idx + keyword.length;

      if (occurrences.length >= 10) break;
    }

    if (occurrences.length > 0) {
      results.push({ keyword, occurrences });
    }
  }

  return results;
}

export interface TraceInput {
  routeName: string;
  characters: string[];
  genre?: string;
  fanficOptions?: Record<string, any>;
  languageCode?: string;
  userProfileFields?: string[];
  hasSelfInsert: boolean;
  selfInsertChar?: string;
}

export interface TracePromptData {
  role: string;
  content: string;
}

export function tracePrompt(
  input: TraceInput,
  promptOrMessages: string | TracePromptData[]
): string | null {
  if (!isEnabled()) return null;

  const traceId = randomUUID().substring(0, 8);
  const timestamp = new Date().toISOString();

  let messages: PromptTraceEntry['messages'];
  let fullText: string;

  if (typeof promptOrMessages === 'string') {
    const masked = maskSensitive(promptOrMessages);
    const { head, tail } = extractSnippets(promptOrMessages);
    messages = [{
      role: 'prompt',
      length: promptOrMessages.length,
      headSnippet: head,
      tailSnippet: tail,
    }];
    fullText = masked;
  } else {
    messages = promptOrMessages.map(m => {
      const { head, tail } = extractSnippets(m.content);
      return {
        role: m.role,
        length: m.content.length,
        headSnippet: head,
        tailSnippet: tail,
      };
    });
    fullText = maskSensitive(promptOrMessages.map(m => `[${m.role}]\n${m.content}`).join('\n\n'));
  }

  const keywordContexts = extractKeywordContexts(
    typeof promptOrMessages === 'string' ? promptOrMessages : promptOrMessages.map(m => m.content).join('\n')
  );

  const entry: PromptTraceEntry = {
    traceId,
    timestamp,
    routeName: input.routeName,
    inputSummary: {
      characters: input.characters,
      hasSelfInsert: input.hasSelfInsert,
      selfInsertChar: input.selfInsertChar,
      genre: input.genre,
      fanficOptions: input.fanficOptions ? sanitizeFanficOptions(input.fanficOptions) : undefined,
      languageCode: input.languageCode,
      userProfileFields: input.userProfileFields,
    },
    messages,
    keywordContexts,
    promptTotalLength: typeof promptOrMessages === 'string'
      ? promptOrMessages.length
      : promptOrMessages.reduce((sum, m) => sum + m.content.length, 0),
  };

  traceBuffer.push(entry);
  while (traceBuffer.length > TRACE_BUFFER_SIZE) {
    traceBuffer.shift();
  }

  console.log(`[PROMPT_TRACE] traceId=${traceId} route=${input.routeName} chars=[${input.characters.join(',')}] selfInsert=${input.hasSelfInsert}${input.selfInsertChar ? ` (${input.selfInsertChar})` : ''} promptLen=${entry.promptTotalLength} keywords=${keywordContexts.map(k => `${k.keyword}(${k.occurrences.length})`).join(',')}`);

  if (keywordContexts.length > 0) {
    for (const kc of keywordContexts) {
      for (const occ of kc.occurrences.slice(0, 3)) {
        console.log(`[PROMPT_TRACE:KW] traceId=${traceId} keyword="${kc.keyword}" @${occ.position}: ...${occ.context.substring(0, 120)}...`);
      }
    }
  }

  return traceId;
}

function sanitizeFanficOptions(opts: Record<string, any>): Record<string, any> {
  const safe: Record<string, any> = {};
  const allowedKeys = ['tone', 'style', 'plot', 'genre', 'trope', 'relationship', 'location', 'time', 'hook', 'adultContent', 'adultIntensity', 'userPlotSummary', 'userMustSeeScenes', 'userLocation', 'userEra', 'userTrope', 'userTone'];
  for (const key of allowedKeys) {
    if (opts[key] !== undefined) {
      safe[key] = typeof opts[key] === 'string' && opts[key].length > 100
        ? opts[key].substring(0, 100) + '...'
        : opts[key];
    }
  }
  return safe;
}

export function getRecentTraces(): PromptTraceEntry[] {
  return [...traceBuffer];
}

export function getTraceById(traceId: string): PromptTraceEntry | undefined {
  return traceBuffer.find(t => t.traceId === traceId);
}

export function registerTraceEndpoints(app: any): void {
  app.get('/__prompt_trace', (_req: any, res: any) => {
    if (!isEnabled()) {
      return res.status(404).json({ message: 'Not found' });
    }
    const traces = getRecentTraces().map(t => ({
      traceId: t.traceId,
      timestamp: t.timestamp,
      routeName: t.routeName,
      characters: t.inputSummary.characters,
      hasSelfInsert: t.inputSummary.hasSelfInsert,
      selfInsertChar: t.inputSummary.selfInsertChar,
      genre: t.inputSummary.genre,
      promptTotalLength: t.promptTotalLength,
      keywordSummary: t.keywordContexts.map(k => `${k.keyword}(${k.occurrences.length})`),
    }));
    res.json({ count: traces.length, traces });
  });

  app.get('/__prompt_trace/:traceId', (req: any, res: any) => {
    if (!isEnabled()) {
      return res.status(404).json({ message: 'Not found' });
    }
    const trace = getTraceById(req.params.traceId);
    if (!trace) {
      return res.status(404).json({ message: 'Trace not found' });
    }
    res.json(trace);
  });
}
