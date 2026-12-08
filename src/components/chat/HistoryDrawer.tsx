import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { MessageSquare, Pencil, Search, Trash2, X } from "lucide-react";
import type { Conversation } from "../../types/chat";
import { useChatStore } from "../../stores/chat";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import { ConfirmDialog } from "../ui/alert-dialog";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "../ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";
import { Input } from "../ui/input";

function startOfDay(date: Date): number {
  const copy = new Date(date);
  copy.setHours(0, 0, 0, 0);
  return copy.getTime();
}

function groupLabel(updatedAt: number, t: (key: string) => string): string {
  const now = Date.now();
  const today = startOfDay(new Date(now));
  const yesterday = today - 86_400_000;
  if (updatedAt >= today) return t("chat.today");
  if (updatedAt >= yesterday) return t("chat.yesterday");
  if (updatedAt >= now - 7 * 86_400_000) return t("chat.previous7Days");
  return t("chat.older");
}

function ConversationItem({
  conversation,
  active,
  onSelect,
  onDelete,
}: {
  conversation: Conversation;
  active: boolean;
  onSelect: () => void;
  onDelete: () => void;
}) {
  const { t } = useTranslation();
  const renameConversation = useChatStore((state) => state.renameConversation);
  const [renaming, setRenaming] = useState(false);
  const [value, setValue] = useState(conversation.title);

  const commitRename = async () => {
    setRenaming(false);
    if (value.trim() && value.trim() !== conversation.title) {
      await renameConversation(conversation.id, value);
    } else {
      setValue(conversation.title);
    }
  };

  if (renaming) {
    return (
      <div className="px-1 py-1">
        <Input
          autoFocus
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onBlur={() => void commitRename()}
          onKeyDown={(event) => {
            if (event.key === "Enter") void commitRename();
            if (event.key === "Escape") {
              setRenaming(false);
              setValue(conversation.title);
            }
          }}
          className="h-8 text-xs"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "group flex items-center gap-1 rounded-lg px-1",
        active
          ? "bg-buddy-50 text-buddy-900 dark:bg-buddy-950/70 dark:text-buddy-100"
          : "text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800",
      )}
    >
      <button
        type="button"
        onClick={onSelect}
        className="flex min-w-0 flex-1 items-center gap-2 px-2 py-2 text-left text-xs"
      >
        <MessageSquare className="size-3.5 shrink-0 opacity-60" />
        <span className="truncate">{conversation.title}</span>
      </button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="rounded-md p-1 text-slate-400 opacity-0 transition hover:bg-white/60 hover:text-slate-700 group-hover:opacity-100 dark:hover:bg-slate-700 dark:hover:text-slate-200"
            aria-label={t("actions")}
          >
            <span className="block size-4 text-center text-base leading-4">⋯</span>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onSelect={() => setRenaming(true)}>
            <Pencil className="size-3.5" />
            {t("chat.rename")}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={onDelete} className="text-red-600 dark:text-red-400">
            <Trash2 className="size-3.5" />
            {t("chat.deleteChat")}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}

export function HistoryDrawer({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const conversations = useChatStore((state) => state.conversations);
  const activeId = useChatStore((state) => state.activeConversationId);
  const selectConversation = useChatStore((state) => state.selectConversation);
  const deleteConversation = useChatStore((state) => state.deleteConversation);
  const [search, setSearch] = useState("");
  const [pendingDelete, setPendingDelete] = useState<Conversation | null>(null);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return query
      ? conversations.filter((conversation) => conversation.title.toLowerCase().includes(query))
      : conversations;
  }, [conversations, search]);

  const groups = useMemo(() => {
    const result: Array<{ label: string; items: Conversation[] }> = [];
    for (const conversation of filtered) {
      const label = groupLabel(conversation.updatedAt, t);
      const group = result.find((item) => item.label === label);
      if (group) group.items.push(conversation);
      else result.push({ label, items: [conversation] });
    }
    return result;
  }, [filtered, t]);

  return (
    <>
      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent
          hideClose
          className="left-0 top-0 h-full w-80 max-w-[92vw] translate-x-0 translate-y-0 grid-rows-[auto_auto_1fr] gap-0 rounded-none border-y-0 border-l-0 p-0"
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3 dark:border-slate-800">
            <div>
              <DialogTitle className="text-sm">{t("history")}</DialogTitle>
              <DialogDescription className="sr-only">{t("chat.searchHistory")}</DialogDescription>
            </div>
            <DialogClose asChild>
              <Button variant="ghost" size="icon">
                <X className="size-4" />
                <span className="sr-only">{t("close")}</span>
              </Button>
            </DialogClose>
          </div>
          <div className="border-b border-slate-100 p-3 dark:border-slate-800">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder={t("chat.searchHistory")}
                className="h-8 pl-8 text-xs"
              />
            </div>
          </div>
          <div className="min-h-0 overflow-y-auto p-2">
            {groups.length === 0 ? (
              <p className="px-3 py-8 text-center text-xs text-slate-400">
                {t("chat.noHistory")}
              </p>
            ) : (
              groups.map((group) => (
                <div key={group.label} className="mb-3">
                  <p className="px-2 py-1 text-[11px] font-medium uppercase tracking-wide text-slate-400">
                    {group.label}
                  </p>
                  <div className="space-y-0.5">
                    {group.items.map((conversation) => (
                      <ConversationItem
                        key={conversation.id}
                        conversation={conversation}
                        active={conversation.id === activeId}
                        onSelect={() => {
                          void selectConversation(conversation.id);
                          onOpenChange(false);
                        }}
                        onDelete={() => setPendingDelete(conversation)}
                      />
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(next) => {
          if (!next) setPendingDelete(null);
        }}
        title={t("chat.deleteChat")}
        description={
          pendingDelete
            ? t("chat.confirmDeleteChat", { title: pendingDelete.title })
            : ""
        }
        cancelLabel={t("cancel")}
        actionLabel={t("delete")}
        onConfirm={() => {
          if (pendingDelete) void deleteConversation(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </>
  );
}

