import { useMemo } from "react";

interface SafeStoryRendererProps {
  content: string;
  className?: string;
  style?: React.CSSProperties;
  "data-testid"?: string;
}

const LEGACY_STYLE: React.CSSProperties = {
  whiteSpace: "pre-wrap",
  wordBreak: "break-word",
  overflowWrap: "anywhere",
};

interface ParsedBlock {
  type: "paragraph" | "blank";
  text: string;
}

function parseRichBlocks(content: string): ParsedBlock[] {
  const blocks: ParsedBlock[] = [];
  const parts = content.split(/\n\n+/);
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.length > 0) {
      blocks.push({ type: "paragraph", text: trimmed });
    } else {
      blocks.push({ type: "blank", text: "" });
    }
  }
  return blocks;
}

function shouldUseLegacy(content: string, blocks: ParsedBlock[]): boolean {
  const paragraphBlocks = blocks.filter((b) => b.type === "paragraph");

  if (paragraphBlocks.length <= 1 && content.length >= 2000) {
    return true;
  }

  const hasDoubleNewline = /\n\n/.test(content);
  const hasSingleNewline = /\n/.test(content);

  if (!hasDoubleNewline && hasSingleNewline && paragraphBlocks.length <= 1) {
    return true;
  }

  if (paragraphBlocks.length < 2) {
    return true;
  }

  return false;
}

export function SafeStoryRenderer({
  content,
  className,
  style,
  "data-testid": testId,
}: SafeStoryRendererProps) {
  const { useLegacy, blocks } = useMemo(() => {
    if (!content) return { useLegacy: true, blocks: [] };
    const parsed = parseRichBlocks(content);
    const legacy = shouldUseLegacy(content, parsed);
    return { useLegacy: legacy, blocks: parsed };
  }, [content]);

  if (!content) return null;

  if (useLegacy) {
    return (
      <div
        className={className}
        style={{ ...LEGACY_STYLE, ...style }}
        data-testid={testId}
        data-render-mode="legacy"
      >
        {content}
      </div>
    );
  }

  return (
    <div
      className={className}
      style={{ ...LEGACY_STYLE, ...style }}
      data-testid={testId}
      data-render-mode="rich"
    >
      {blocks
        .filter((b) => b.type === "paragraph")
        .map((block, i) => (
          <p key={i} style={{ marginBottom: "0.75em", whiteSpace: "pre-wrap" }}>
            {block.text}
          </p>
        ))}
    </div>
  );
}

export { parseRichBlocks, shouldUseLegacy };
export type { ParsedBlock };
