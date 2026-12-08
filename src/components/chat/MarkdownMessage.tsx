import { useState, type ComponentPropsWithoutRef, useRef } from "react";
import ReactMarkdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import rehypeHighlight from "rehype-highlight";
import rehypeSanitize from "rehype-sanitize";
import { Check, Copy, ExternalLink } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "../../lib/utils";

function CodeBlock({ children, className, ...props }: ComponentPropsWithoutRef<"pre">) {
  const { t } = useTranslation();
  const ref = useRef<HTMLPreElement>(null);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    const text = ref.current?.innerText ?? "";
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1_500);
  };

  return (
    <div className="group relative my-3">
      <pre
        ref={ref}
        className={cn(
          "overflow-x-auto rounded-xl border border-slate-200 bg-slate-950 p-3 pr-12 text-xs leading-5 text-slate-100 dark:border-slate-700",
          className,
        )}
        {...props}
      >
        {children}
      </pre>
      <button
        type="button"
        onClick={() => void copy()}
        className="absolute right-2 top-2 rounded-md border border-white/10 bg-white/10 p-1.5 text-slate-300 opacity-0 transition hover:bg-white/20 group-hover:opacity-100"
        aria-label={copied ? t("chat.copiedCode") : t("chat.copyCode")}
      >
        {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
      </button>
    </div>
  );
}

const components: Components = {
  pre: ({ node: _node, ...props }) => <CodeBlock {...props} />,
  a: ({ node: _node, ...props }) => (
    <a
      {...props}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-buddy-700 underline decoration-buddy-300 underline-offset-2 hover:text-buddy-800 dark:text-buddy-300 dark:hover:text-buddy-200"
    />
  ),
  img: ({ node: _node, src, alt }) => (
    <a
      href={typeof src === "string" ? src : undefined}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-xs text-buddy-700 underline dark:text-buddy-300"
    >
      <ExternalLink className="size-3" />
      {alt || "image"}
    </a>
  ),
};

export function MarkdownMessage({
  content,
  streaming = false,
}: {
  content: string;
  streaming?: boolean;
}) {
  return (
    <div className="markdown text-sm leading-6 text-slate-800 dark:text-slate-200">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeSanitize, rehypeHighlight]}
        components={components}
      >
        {content}
      </ReactMarkdown>
      {streaming ? (
        <span className="ml-0.5 inline-block h-4 w-1.5 animate-pulse rounded-sm bg-buddy-500 align-[-2px]" />
      ) : null}
    </div>
  );
}

