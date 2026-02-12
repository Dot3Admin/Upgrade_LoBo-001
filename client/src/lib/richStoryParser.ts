export type StoryToken =
  | { kind: "paragraph"; text: string }
  | { kind: "dialogue"; text: string }
  | { kind: "thought"; speaker?: string; text: string }
  | { kind: "chat"; speaker?: string; text: string; direction?: "out" | "in" | "unknown" };

const SMS_KEYWORDS: Record<string, string[]> = {
  ko: ["문자", "메시지", "카톡", "톡", "답장", "보냈다", "왔습니다", "핸드폰", "폰", "전화"],
  ja: ["メッセージ", "返信", "送った", "スマホ", "携帯", "LINE", "通知"],
  en: ["text", "message", "reply", "sent", "phone", "mobile", "dm", "notification"],
  zh: ["短信", "消息", "信息", "回复", "发送", "手机", "通知", "微信"],
  es: ["mensaje", "texto", "respuesta", "enviado", "teléfono", "móvil"],
  pt: ["mensagem", "texto", "resposta", "enviado", "celular", "telemóvel"],
  ru: ["сообщение", "смс", "ответ", "отправил", "телефон", "уведомление"],
  hi: ["संदेश", "मैसेज", "जवाब", "भेजा", "फोन", "नोटिफिकेशन"],
  th: ["ข้อความ", "ส่ง", "ตอบ", "โทรศัพท์", "มือถือ", "แจ้งเตือน", "ไลน์"],
  ph: ["mensaheng", "text", "reply", "sinend", "phone", "cellphone", "notification"],
};

const CAN_LOWERCASE = new Set(["en", "es", "pt", "ph"]);

const THOUGHT_RE =
  /^\[([^\]]{1,30})\]\s*[""'「『']([\s\S]+?)[""'」』']\s*$/u;

const QUOTE_WRAP_RE =
  /^[""「『']([\s\S]+?)[""」』']\s*$/u;

function getSmsKeywords(lang: string): string[] {
  const base = lang.substring(0, 2).toLowerCase();
  return SMS_KEYWORDS[base] || SMS_KEYWORDS.en;
}

function hasSmsSignal(text: string, lang: string): boolean {
  const keywords = getSmsKeywords(lang);
  const canLower = CAN_LOWERCASE.has(lang.substring(0, 2).toLowerCase());
  const haystack = canLower ? text.toLowerCase() : text;
  return keywords.some((kw) => haystack.includes(canLower ? kw.toLowerCase() : kw));
}

export function parseStoryTokens(
  storyText: string,
  lang: string = "ko",
): StoryToken[] {
  if (!storyText || !storyText.trim()) return [];

  const paragraphs = storyText.split(/\n\n+/).filter((p) => p.trim());
  const tokens: StoryToken[] = [];

  for (let i = 0; i < paragraphs.length; i++) {
    const raw = paragraphs[i].trim();
    if (!raw) continue;

    const thoughtMatch = raw.match(THOUGHT_RE);
    if (thoughtMatch) {
      tokens.push({
        kind: "thought",
        speaker: thoughtMatch[1].trim(),
        text: thoughtMatch[2].trim(),
      });
      continue;
    }

    const quoteMatch = raw.match(QUOTE_WRAP_RE);
    if (quoteMatch) {
      const prevContext =
        i > 0 ? paragraphs[i - 1] : "";
      const combinedContext = prevContext + " " + raw;

      if (hasSmsSignal(combinedContext, lang)) {
        tokens.push({
          kind: "chat",
          text: quoteMatch[1].trim(),
          direction: "unknown",
        });
      } else {
        tokens.push({ kind: "dialogue", text: raw });
      }
      continue;
    }

    tokens.push({ kind: "paragraph", text: raw });
  }

  return tokens;
}
