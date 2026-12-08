import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { getBuiltinPrompts, deleteCustomPrompt, upsertCustomPrompt } from "../../lib/storage/prompts";
import { useSettingsStore } from "../../stores/settings";
import type { PromptTemplate } from "../../types/chat";
import { Button } from "../ui/button";
import { ConfirmDialog } from "../ui/alert-dialog";
import { Input, Label, Textarea } from "../ui/input";

function PromptForm({
  prompt,
  onSaved,
  onCancel,
}: {
  prompt?: PromptTemplate | null;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(prompt?.name ?? "");
  const [description, setDescription] = useState(prompt?.description ?? "");
  const [template, setTemplate] = useState(prompt?.template ?? "");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const save = async () => {
    if (!name.trim() || !template.trim()) {
      setError(t("errors.requestFailed"));
      return;
    }
    setSaving(true);
    try {
      await upsertCustomPrompt({
        id: prompt?.id ?? "",
        name: name.trim(),
        description: description.trim() || undefined,
        template: template.trim(),
        builtin: false,
      });
      toast.success(t("settings.promptSaved"));
      onSaved();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="prompt-name">{t("settings.promptName")}</Label>
          <Input
            id="prompt-name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="prompt-description">{t("settings.promptDescription")}</Label>
          <Input
            id="prompt-description"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="prompt-template">{t("settings.promptTemplate")}</Label>
          <Textarea
            id="prompt-template"
            value={template}
            onChange={(event) => setTemplate(event.target.value)}
            className="min-h-28 font-mono text-xs"
          />
          <p className="text-[11px] text-slate-400">{t("settings.promptVariables")}</p>
        </div>
        {error ? <p className="text-xs text-red-500">{error}</p> : null}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onCancel} disabled={saving}>
          {t("cancel")}
        </Button>
        <Button onClick={() => void save()} disabled={saving}>
          {saving ? t("saving") : t("settings.savePrompt")}
        </Button>
      </div>
    </div>
  );
}

export function PromptsSection() {
  const { t } = useTranslation();
  const settings = useSettingsStore((state) => state.settings);
  const customPrompts = useSettingsStore((state) => state.customPrompts);
  const refreshPrompts = useSettingsStore((state) => state.refreshPrompts);
  const [editing, setEditing] = useState<PromptTemplate | "new" | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PromptTemplate | null>(null);

  useEffect(() => {
    void refreshPrompts();
  }, [refreshPrompts]);

  const builtIn = getBuiltinPrompts(settings.language);

  const handleSaved = async () => {
    await refreshPrompts();
    setEditing(null);
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    await deleteCustomPrompt(pendingDelete.id);
    await refreshPrompts();
    setPendingDelete(null);
    toast.success(t("settings.promptDeleted"));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {t("settings.promptsTitle")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
            {t("settings.promptsDescription")}
          </p>
        </div>
        <Button size="sm" onClick={() => setEditing("new")}>
          <Plus className="size-4" />
          {t("settings.addPrompt")}
        </Button>
      </div>

      {editing ? (
        <PromptForm
          prompt={editing === "new" ? null : editing}
          onSaved={() => void handleSaved()}
          onCancel={() => setEditing(null)}
        />
      ) : null}

      <div className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
          {t("settings.builtin")}
        </p>
        {builtIn.map((prompt) => (
          <div
            key={prompt.id}
            className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"
          >
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{prompt.name}</p>
            <p className="mt-1 text-xs text-slate-400">{prompt.description}</p>
            <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
              {prompt.template}
            </p>
          </div>
        ))}
      </div>

      <div className="space-y-2">
        <p className="text-xs font-medium uppercase tracking-wide text-slate-400">
          {t("settings.custom")}
        </p>
        {customPrompts.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-300 p-5 text-center text-xs text-slate-400 dark:border-slate-700">
            {t("settings.noPromptsHint")}
          </p>
        ) : (
          customPrompts.map((prompt) => (
            <div
              key={prompt.id}
              className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  {prompt.name}
                </p>
                {prompt.description ? (
                  <p className="mt-1 text-xs text-slate-400">{prompt.description}</p>
                ) : null}
                <p className="mt-2 line-clamp-2 text-xs leading-5 text-slate-500 dark:text-slate-400">
                  {prompt.template}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button variant="ghost" size="icon" onClick={() => setEditing(prompt)}>
                  <Pencil className="size-3.5" />
                </Button>
                <Button variant="ghost" size="icon" onClick={() => setPendingDelete(prompt)}>
                  <Trash2 className="size-3.5 text-red-500" />
                </Button>
              </div>
            </div>
          ))
        )}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title={t("settings.deletePrompt")}
        description={
          pendingDelete
            ? t("settings.confirmDeletePrompt", { name: pendingDelete.name })
            : ""
        }
        cancelLabel={t("cancel")}
        actionLabel={t("delete")}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}

