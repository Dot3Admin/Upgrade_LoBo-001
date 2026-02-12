import { parseStoryTokens, type StoryToken } from "@/lib/richStoryParser";
import { useMemo } from "react";
import { MessageCircle } from "lucide-react";

interface RichStoryRendererProps {
  text: string;
  lang?: string;
  className?: string;
  compact?: boolean;
}

function DialogueBlock({ text }: { text: string }) {
  return (
    <div
      className="relative pl-3 border-l-2 border-purple-500/30 my-1.5 leading-[1.75]"
      data-testid="rich-dialogue"
    >
      <span className="text-slate-100">{text}</span>
    </div>
  );
}

function ThoughtBlock({ speaker, text }: { speaker?: string; text: string }) {
  return (
    <div
      className="relative pl-4 my-1 flex items-start gap-1.5"
      data-testid="rich-thought"
    >
      <span className="text-slate-500 text-[10px] mt-0.5 select-none flex-shrink-0">…</span>
      <div className="text-slate-400/80 text-[0.92em] italic font-light leading-relaxed">
        {speaker && (
          <span className="text-slate-500 text-[0.85em] not-italic mr-1">[{speaker}]</span>
        )}
        <span>'{text}'</span>
      </div>
    </div>
  );
}

function ChatBlock({ text, speaker, direction }: { text: string; speaker?: string; direction?: "out" | "in" | "unknown" }) {
  const isOut = direction === "out";
  return (
    <div
      className={`flex ${isOut ? "justify-end" : "justify-start"} my-1.5`}
      data-testid="rich-chat"
    >
      <div
        className={`max-w-[85%] px-3 py-2 rounded-2xl text-sm leading-relaxed border ${
          isOut
            ? "bg-purple-600/20 border-purple-500/20 text-purple-100 rounded-br-md"
            : "bg-slate-700/40 border-slate-600/30 text-slate-200 rounded-bl-md"
        }`}
      >
        {speaker && (
          <div className="text-[10px] text-slate-400 mb-0.5 flex items-center gap-1">
            <MessageCircle className="w-2.5 h-2.5" />
            {speaker}
          </div>
        )}
        <span>{text}</span>
      </div>
    </div>
  );
}

function ParagraphBlock({ text }: { text: string }) {
  return (
    <p
      className="text-slate-200 leading-[1.8] my-1"
      data-testid="rich-paragraph"
    >
      {text}
    </p>
  );
}

function TokenRenderer({ token }: { token: StoryToken }) {
  switch (token.kind) {
    case "dialogue":
      return <DialogueBlock text={token.text} />;
    case "thought":
      return <ThoughtBlock speaker={token.speaker} text={token.text} />;
    case "chat":
      return <ChatBlock text={token.text} speaker={token.speaker} direction={token.direction} />;
    case "paragraph":
      return <ParagraphBlock text={token.text} />;
  }
}

export function RichStoryRenderer({ text, lang = "ko", className, compact }: RichStoryRendererProps) {
  const tokens = useMemo(() => parseStoryTokens(text, lang), [text, lang]);

  if (tokens.length === 0) return null;

  if (compact) {
    return (
      <span className={className ?? ""} data-testid="rich-story-compact">
        {tokens.map((t) => t.text).join(" ")}
      </span>
    );
  }

  return (
    <div className={`rich-story-renderer space-y-0.5 ${className ?? ""}`} data-testid="rich-story">
      {tokens.map((token, i) => (
        <TokenRenderer key={i} token={token} />
      ))}
    </div>
  );
}
