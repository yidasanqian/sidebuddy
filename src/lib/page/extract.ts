import { Readability } from "@mozilla/readability";
import TurndownService from "turndown";
import type { PageContext } from "../../types/chat";
import { truncateAtBoundary } from "./truncate";

const turndown = new TurndownService({
  headingStyle: "atx",
  bulletListMarker: "-",
  codeBlockStyle: "fenced",
});

function metaContent(selector: string): string | undefined {
  const element = document.querySelector<HTMLMetaElement>(selector);
  return element?.content?.trim() || undefined;
}

export function getPageMeta(): { title: string; url: string } {
  return {
    title: document.title || location.hostname,
    url: location.href,
  };
}

export function extractPageContext(maxChars: number, selection?: string): PageContext {
  const title = document.title || location.hostname;
  const url = location.href;
  const lang = document.documentElement.lang || undefined;
  const siteName =
    metaContent('meta[property="og:site_name"]') ??
    metaContent('meta[name="application-name"]') ??
    undefined;

  let markdown = "";
  try {
    const cloned = document.cloneNode(true) as Document;
    const article = new Readability(cloned).parse();
    if (article?.content) {
      markdown = turndown.turndown(article.content);
    }
  } catch {
    markdown = "";
  }

  if (markdown.trim().length < 200) {
    markdown = document.body?.innerText ?? "";
  }
  if (!markdown.trim()) {
    markdown = document.documentElement.innerText ?? "";
  }

  const truncated = truncateAtBoundary(markdown, maxChars);
  return {
    title,
    url,
    siteName,
    lang,
    markdown: truncated.text,
    selection: selection?.slice(0, 4_000),
    truncated: truncated.truncated,
    capturedAt: Date.now(),
  };
}

