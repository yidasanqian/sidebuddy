import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pencil, Plus, Star, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useSettingsStore } from "../../stores/settings";
import type { ProviderProfile } from "../../types/chat";
import { getModelLabel, getProfileModels } from "../../lib/ai/selection";
import { PROTOCOL_LABELS } from "../../lib/ai/protocols";
import { Button } from "../ui/button";
import { ConfirmDialog } from "../ui/alert-dialog";
import { ProviderForm } from "./ProviderForm";

export function ModelsSection() {
  const { t } = useTranslation();
  const profiles = useSettingsStore((state) => state.profiles);
  const activeProfileId = useSettingsStore((state) => state.settings.activeProfileId);
  const refreshProfiles = useSettingsStore((state) => state.refreshProfiles);
  const setActiveProfile = useSettingsStore((state) => state.setActiveProfile);
  const deleteProfile = useSettingsStore((state) => state.deleteProfile);
  const [editingId, setEditingId] = useState<string | "new" | null>(null);
  const [pendingDelete, setPendingDelete] = useState<ProviderProfile | null>(null);

  useEffect(() => {
    if (profiles.length === 0 && editingId === null) setEditingId("new");
  }, [profiles.length, editingId]);

  const editingProfile =
    editingId && editingId !== "new"
      ? (profiles.find((profile) => profile.id === editingId) ?? null)
      : null;

  const handleSaved = async (profile: ProviderProfile) => {
    await refreshProfiles();
    const current = useSettingsStore.getState().settings.activeProfileId;
    if (!current) await setActiveProfile(profile.id);
    setEditingId(null);
  };

  const handleDelete = async () => {
    if (!pendingDelete) return;
    await deleteProfile(pendingDelete.id);
    setPendingDelete(null);
    toast.success(t("settings.providerDeleted"));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            {t("settings.modelsTitle")}
          </h2>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
            {t("settings.modelsDescription")}
          </p>
        </div>
        <Button onClick={() => setEditingId("new")} size="sm">
          <Plus className="size-4" />
          {t("settings.addProvider")}
        </Button>
      </div>

      {editingId ? (
        <ProviderForm
          key={editingId}
          profile={editingProfile}
          onSaved={handleSaved}
          onCancel={() => setEditingId(null)}
          onDelete={(profile) => setPendingDelete(profile)}
        />
      ) : null}

      {profiles.length === 0 && !editingId ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
          <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
            {t("settings.noProviders")}
          </p>
          <p className="mt-1 text-xs text-slate-400">{t("settings.noProvidersHint")}</p>
        </div>
      ) : null}

      <div className="grid gap-3">
        {profiles.map((profile) => {
          const isActive = profile.id === activeProfileId;
          const modelCount = getProfileModels(profile).length;
          return (
            <article
              key={profile.id}
              className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {profile.name}
                    </h3>
                    {isActive ? (
                      <span className="rounded-full bg-buddy-50 px-2 py-0.5 text-[11px] font-medium text-buddy-700 dark:bg-buddy-950 dark:text-buddy-200">
                        {t("default")}
                      </span>
                    ) : null}
                    <span
                      className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                      title={profile.model}
                    >
                      {getModelLabel(profile.model, profile.modelLabels)}
                    </span>
                    {modelCount > 1 ? (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                        {t("settings.modelsSelected", { count: modelCount })}
                      </span>
                    ) : null}
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      {PROTOCOL_LABELS[profile.protocol]}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                      {profile.keyStorage === "session"
                        ? t("settings.keyStorageSession")
                        : t("settings.keyStorageLocal")}
                    </span>
                  </div>
                  <p className="mt-1 truncate text-xs text-slate-400">{profile.baseUrl}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {!isActive ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => void setActiveProfile(profile.id)}
                    >
                      <Star className="size-3.5" />
                      {t("settings.setDefault")}
                    </Button>
                  ) : null}
                  <Button variant="ghost" size="icon" onClick={() => setEditingId(profile.id)}>
                    <Pencil className="size-3.5" />
                    <span className="sr-only">{t("edit")}</span>
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => setPendingDelete(profile)}>
                    <Trash2 className="size-3.5 text-red-500" />
                    <span className="sr-only">{t("delete")}</span>
                  </Button>
                </div>
              </div>
            </article>
          );
        })}
      </div>

      <ConfirmDialog
        open={Boolean(pendingDelete)}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title={t("settings.deleteProvider")}
        description={
          pendingDelete
            ? t("settings.confirmDeleteProvider", { name: pendingDelete.name })
            : ""
        }
        cancelLabel={t("cancel")}
        actionLabel={t("delete")}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}

