export type TruncateResult = {
  text: string;
  truncated: boolean;
};

function isHighSurrogate(code: number): boolean {
  return code >= 0xd800 && code <= 0xdbff;
}

export function truncateAtBoundary(input: string, maxChars: number): TruncateResult {
  const text = input.replace(/\r\n/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (text.length <= maxChars) {
    return { text, truncated: false };
  }

  let end = Math.max(0, maxChars);
  if (end > 0 && end < text.length && isHighSurrogate(text.charCodeAt(end - 1))) {
    end -= 1;
  }

  const slice = text.slice(0, end);
  const lastBreak = Math.max(
    slice.lastIndexOf("\n\n"),
    slice.lastIndexOf("\n"),
    slice.lastIndexOf(". "),
    slice.lastIndexOf("。"),
    slice.lastIndexOf("！"),
    slice.lastIndexOf("？"),
  );
  const cutoff = lastBreak > maxChars * 0.6 ? lastBreak : end;
  return {
    text: `${slice.slice(0, cutoff).trimEnd()}\n\n[truncated]`,
    truncated: true,
  };
}

