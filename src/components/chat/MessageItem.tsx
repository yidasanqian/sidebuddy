import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertCircle, Cat, Check, Copy, RotateCcw, TextSelect } from "lucide-react";
import type { ChatMessage } from "../../types/chat";
import { formatChatError } from "../../lib/ai/format-error";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { Spinner } from "../ui/spinner";
import { MarkdownMessage } from "./MarkdownMessage";

function ContextChips({ message }: { message: ChatMessage }) {
  const { t } = useTranslation();
  const context = message.context;
  if (!context) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1.5">
      {context.pageIncluded && context.title ? (
        <span className="inline-flex max-w-full items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[11px] text-white/90">
          <span className="truncate">{context.title}</span>
          {context.truncated ? <span className="text-white/60">…</span> : null}
        </span>
      ) : null}
      {context.selectionLength ? (
        <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-2 py-0.5 text-[11px] text-white/90">
          <TextSelect className="size-3" />
          {t("chat.selectionChip", { count: context.selectionLength })}
        </span>
      ) : null}
    </div>
  );
}

export function MessageItem({
  message,
  onRetry,
}: {
  message: ChatMessage;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[88%] rounded-2xl rounded-br-md bg-buddy-600 px-3.5 py-2.5 text-sm leading-6 text-white shadow-sm">
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
          <ContextChips message={message} />
        </div>
      </div>
    );
  }

  const streaming = message.status === "streaming";
  const errorText = formatChatError(message.error, message.errorStatus, t);
  const hasUsage =
    message.usage?.promptTokens !== undefined || message.usage?.completionTokens !== undefined;

  const copy = async () => {
    if (!message.content) return;
    await navigator.clipboard.writeText(message.content);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1_500);
  };

  return (
    <div className="flex gap-2.5">
      <div className="mt-0.5 grid size-7 shrink-0 place-items-center rounded-lg bg-buddy-100 text-[11px] font-bold text-buddy-700 dark:bg-buddy-950 dark:text-buddy-200">
        <Cat className="size-4" />
      </div>
      <div className="min-w-0 flex-1">
        {message.reasoning ? (
          <details className="mb-2 rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-500 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-400">
            <summary className="cursor-pointer select-none font-medium">
              {t("chat.thinking")}
            </summary>
            <p className="mt-2 whitespace-pre-wrap leading-5">{message.reasoning}</p>
          </details>
        ) : null}

        {message.content ? (
          <MarkdownMessage content={message.content} streaming={streaming} />
        ) : streaming ? (
          <div className="flex items-center gap-2 text-sm text-slate-400">
            <Spinner />
            {t("loading")}
          </div>
        ) : null}

        {message.status === "error" ? (
          <div className="mt-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/70 dark:bg-red-950/30 dark:text-red-200">
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 size-3.5 shrink-0" />
              <div className="min-w-0 flex-1">
                <p>{errorText}</p>
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-1 h-7 px-2 text-red-700 hover:bg-red-100 dark:text-red-200 dark:hover:bg-red-900/40"
                  onClick={onRetry}
                >
                  <RotateCcw className="size-3" />
                  {t("retry")}
                </Button>
              </div>
            </div>
          </div>
        ) : null}

        {message.status === "stopped" ? (
          <div className="mt-2 flex items-center gap-2 text-xs text-slate-400">
            <span className="rounded-full bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
              {t("chat.stopped")}
            </span>
            <button
              type="button"
              className="inline-flex items-center gap-1 hover:text-slate-700 dark:hover:text-slate-200"
              onClick={onRetry}
            >
              <RotateCcw className="size-3" />
              {t("retry")}
            </button>
          </div>
        ) : null}

        {!streaming && message.content ? (
          <div className="mt-1.5 flex items-center gap-3 text-[11px] text-slate-400">
            <button
              type="button"
              className={cn(
                "inline-flex items-center gap-1 transition hover:text-slate-600 dark:hover:text-slate-200",
                copied && "text-buddy-600 dark:text-buddy-300",
              )}
              onClick={() => void copy()}
            >
              {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
              {copied ? t("copied") : t("copy")}
            </button>
            {hasUsage ? (
              <span>
                {t("chat.tokenUsage", {
                  prompt: message.usage?.promptTokens ?? 0,
                  completion: message.usage?.completionTokens ?? 0,
                })}
              </span>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

