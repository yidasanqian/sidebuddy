import { useEffect, useRef, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowUp,
  ChevronDown,
  Globe2,
  Sparkles,
  Square,
  TextSelect,
  X,
} from "lucide-react";
import { getBuiltinPrompts } from "../../lib/storage/prompts";
import { cn } from "../../lib/utils";
import { useChatStore } from "../../stores/chat";
import { useSettingsStore } from "../../stores/settings";
import { Button } from "../ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { ProviderMenu } from "./ProviderMenu";

export function Composer() {
  const { t } = useTranslation();
  const draft = useChatStore((state) => state.draft);
  const setDraft = useChatStore((state) => state.setDraft);
  const send = useChatStore((state) => state.send);
  const stop = useChatStore((state) => state.stop);
  const isStreaming = useChatStore((state) => state.isStreaming);
  const pageContextEnabled = useChatStore((state) => state.pageContextEnabled);
  const pageMeta = useChatStore((state) => state.pageMeta);
  const pageContextError = useChatStore((state) => state.pageContextError);
  const setPageContextEnabled = useChatStore((state) => state.setPageContextEnabled);
  const selection = useChatStore((state) => state.selection);
  const clearSelection = useChatStore((state) => state.clearSelection);
  const focusNonce = useChatStore((state) => state.focusNonce);
  const language = useSettingsStore((state) => state.settings.language);
  const customPrompts = useSettingsStore((state) => state.customPrompts);
  const profiles = useSettingsStore((state) => state.profiles);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const composingRef = useRef(false);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "0px";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 180)}px`;
  }, [draft]);

  useEffect(() => {
    if (focusNonce > 0) textareaRef.current?.focus();
  }, [focusNonce]);

  const prompts = [...getBuiltinPrompts(language), ...customPrompts];

  const insertPrompt = (template: string) => {
    setDraft(draft.trim() ? `${draft.trim()}\n\n${template}` : template);
    window.setTimeout(() => textareaRef.current?.focus(), 0);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key !== "Enter" || event.shiftKey) return;
    if (composingRef.current || event.nativeEvent.isComposing) return;
    event.preventDefault();
    if (!isStreaming) void send();
  };

  return (
    <div className="border-t border-slate-200 bg-white/95 p-3 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
      {pageContextEnabled || selection ? (
        <div className="mb-2 flex flex-wrap gap-1.5">
          {pageContextEnabled ? (
            <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-buddy-200 bg-buddy-50 px-2 py-1 text-[11px] text-buddy-800 dark:border-buddy-900 dark:bg-buddy-950/60 dark:text-buddy-200">
              <Globe2 className="size-3 shrink-0" />
              <span className="max-w-48 truncate">
                {pageMeta?.title ?? t("chat.pageContextOn")}
              </span>
              <button
                type="button"
                className="rounded-full p-0.5 hover:bg-buddy-100 dark:hover:bg-buddy-900"
                onClick={() => void setPageContextEnabled(false)}
                aria-label={t("remove")}
              >
                <X className="size-3" />
              </button>
            </span>
          ) : null}
          {selection ? (
            <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
              <TextSelect className="size-3 shrink-0" />
              <span className="max-w-44 truncate">
                {t("chat.selectionChip", { count: selection.length })}
              </span>
              <button
                type="button"
                className="rounded-full p-0.5 hover:bg-slate-200 dark:hover:bg-slate-800"
                onClick={clearSelection}
                aria-label={t("remove")}
              >
                <X className="size-3" />
              </button>
            </span>
          ) : null}
        </div>
      ) : null}

      {pageContextError ? (
        <p className="mb-2 text-[11px] text-red-500">{t(pageContextError)}</p>
      ) : null}

      <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm transition focus-within:border-buddy-400 focus-within:ring-2 focus-within:ring-buddy-500/10 dark:border-slate-700 dark:bg-slate-900">
        <textarea
          ref={textareaRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={onKeyDown}
          onCompositionStart={() => {
            composingRef.current = true;
          }}
          onCompositionEnd={() => {
            composingRef.current = false;
          }}
          rows={1}
          placeholder={t("chat.askPlaceholder")}
          className="max-h-44 min-h-9 w-full resize-none bg-transparent px-2 py-1.5 text-sm leading-6 text-slate-900 outline-none placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-500"
        />
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className={cn(
                  "inline-flex size-8 items-center justify-center rounded-lg text-slate-500 transition hover:bg-slate-100 hover:text-slate-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200",
                  pageContextEnabled &&
                    "bg-buddy-50 text-buddy-700 dark:bg-buddy-950 dark:text-buddy-200",
                )}
                onClick={() => void setPageContextEnabled(!pageContextEnabled)}
                aria-label={t("chat.pageContext")}
              >
                <Globe2 className="size-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent>{t("chat.pageContext")}</TooltipContent>
          </Tooltip>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="h-8 gap-1 px-2 text-xs">
                <Sparkles className="size-3.5" />
                <span className="hidden sm:inline">{t("chat.promptLibrary")}</span>
                <ChevronDown className="size-3 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-72">
              <DropdownMenuLabel>{t("settings.builtin")}</DropdownMenuLabel>
              {prompts
                .filter((prompt) => prompt.builtin)
                .map((prompt) => (
                  <DropdownMenuItem key={prompt.id} onSelect={() => insertPrompt(prompt.template)}>
                    <span className="min-w-0">
                      <span className="block truncate">{prompt.name}</span>
                      {prompt.description ? (
                        <span className="block truncate text-[11px] text-slate-400">
                          {prompt.description}
                        </span>
                      ) : null}
                    </span>
                  </DropdownMenuItem>
                ))}
              {prompts.some((prompt) => !prompt.builtin) ? (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel>{t("settings.custom")}</DropdownMenuLabel>
                  {prompts
                    .filter((prompt) => !prompt.builtin)
                    .map((prompt) => (
                      <DropdownMenuItem
                        key={prompt.id}
                        onSelect={() => insertPrompt(prompt.template)}
                      >
                        <span className="truncate">{prompt.name}</span>
                      </DropdownMenuItem>
                    ))}
                </>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>

          <div className="ml-auto flex items-center gap-1">
            <ProviderMenu />
            {isStreaming ? (
              <Button
                size="icon"
                variant="secondary"
                className="size-8 rounded-full"
                onClick={stop}
                aria-label={t("stop")}
              >
                <Square className="size-3.5 fill-current" />
              </Button>
            ) : (
              <Button
                size="icon"
                className="size-8 rounded-full"
                onClick={() => void send()}
                disabled={!draft.trim() || profiles.length === 0}
                aria-label={t("send")}
              >
                <ArrowUp className="size-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

