import { useState, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  Eraser,
  Keyboard,
  Languages,
  Palette,
  PanelRight,
  PanelsTopLeft,
  TextSelect,
} from "lucide-react";
import { toast } from "sonner";
import { setTelemetryConsent } from "../../lib/telemetry";
import { clearAllConversations } from "../../lib/storage/conversations";
import { deleteSideBuddyDb } from "../../lib/storage/db";
import { clearAllSecrets } from "../../lib/storage/secrets";
import { useSettingsStore } from "../../stores/settings";
import type { Language, Theme } from "../../types/chat";
import { Button } from "../ui/button";
import { ConfirmDialog } from "../ui/alert-dialog";
import { Input, Label } from "../ui/input";
import { SelectField } from "../ui/select-field";
import { Switch } from "../ui/switch";

function SettingRow({
  icon,
  title,
  description,
  children,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  children: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 py-4 last:border-0 dark:border-slate-800">
      <div className="flex min-w-0 items-start gap-3">
        <span className="mt-0.5 text-slate-400">{icon}</span>
        <div>
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{title}</p>
          <p className="mt-0.5 text-xs leading-5 text-slate-400">{description}</p>
        </div>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

export function GeneralSection() {
  const { t } = useTranslation();
  const settings = useSettingsStore((state) => state.settings);
  const update = useSettingsStore((state) => state.update);
  const [clearOpen, setClearOpen] = useState(false);

  const clearData = async () => {
    await setTelemetryConsent(false).catch(() => undefined);
    await clearAllConversations();
    await clearAllSecrets();
    await chrome.storage.local.clear();
    await chrome.storage.session.clear();
    await deleteSideBuddyDb();
    toast.success(t("settings.dataCleared"));
    setTimeout(() => window.location.reload(), 300);
  };

  const changeSidePanelMode = async (followTab: boolean) => {
    await update({ sidePanelFollowTab: followTab });
    if (!followTab) {
      toast.info(t("settings.reloadingSidePanelMode"));
      window.setTimeout(() => chrome.runtime.reload(), 700);
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          {t("settings.generalTitle")}
        </h2>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white px-5 dark:border-slate-700 dark:bg-slate-900">
        <SettingRow
          icon={<Languages className="size-4" />}
          title={t("settings.language")}
          description="中文 / English"
        >
          <SelectField
            className="w-40"
            value={settings.language}
            onChange={(event) => void update({ language: event.target.value as Language })}
          >
            <option value="zh-CN">简体中文</option>
            <option value="en">English</option>
          </SelectField>
        </SettingRow>
        <SettingRow
          icon={<Palette className="size-4" />}
          title={t("settings.theme")}
          description={t("settings.themeSystem")}
        >
          <SelectField
            className="w-40"
            value={settings.theme}
            onChange={(event) => void update({ theme: event.target.value as Theme })}
          >
            <option value="system">{t("settings.themeSystem")}</option>
            <option value="light">{t("settings.themeLight")}</option>
            <option value="dark">{t("settings.themeDark")}</option>
          </SelectField>
        </SettingRow>
        <SettingRow
          icon={<PanelsTopLeft className="size-4" />}
          title={t("settings.floatingBall")}
          description={t("settings.floatingBallHint")}
        >
          <Switch
            checked={settings.floatingBallEnabled}
            onCheckedChange={(checked) => void update({ floatingBallEnabled: checked })}
          />
        </SettingRow>
        <SettingRow
          icon={<TextSelect className="size-4" />}
          title={t("settings.selectionToolbar")}
          description={t("settings.selectionToolbarHint")}
        >
          <Switch
            checked={settings.selectionToolbarEnabled}
            onCheckedChange={(checked) => void update({ selectionToolbarEnabled: checked })}
          />
        </SettingRow>
        <SettingRow
          icon={<PanelRight className="size-4" />}
          title={t("settings.sidePanelFollowTab")}
          description={t("settings.sidePanelFollowTabHint")}
        >
          <Switch
            checked={settings.sidePanelFollowTab}
            aria-label={t("settings.sidePanelFollowTab")}
            onCheckedChange={(checked) => void changeSidePanelMode(checked)}
          />
        </SettingRow>
        <SettingRow
          icon={<Keyboard className="size-4" />}
          title={t("settings.shortcut")}
          description={t("settings.shortcutHint")}
        >
          <code className="rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">
            Ctrl+Shift+Y
          </code>
        </SettingRow>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900">
        <Label htmlFor="max-page-chars">{t("settings.maxPageChars")}</Label>
        <div className="mt-2 flex items-center gap-3">
          <Input
            id="max-page-chars"
            type="number"
            min={5000}
            max={50000}
            step={1000}
            value={settings.maxPageChars}
            onChange={(event) => {
              const value = Number(event.target.value);
              if (Number.isFinite(value) && value >= 5000 && value <= 50000) {
                void update({ maxPageChars: value });
              }
            }}
            className="w-36"
          />
          <p className="text-xs text-slate-400">{t("settings.maxPageCharsHint")}</p>
        </div>
      </div>

      <div className="rounded-2xl border border-red-200 bg-red-50/50 p-5 dark:border-red-900/60 dark:bg-red-950/20">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium text-red-800 dark:text-red-200">
              {t("settings.dataTitle")}
            </p>
            <p className="mt-1 text-xs leading-5 text-red-600/80 dark:text-red-300/70">
              {t("settings.clearDataHint")}
            </p>
          </div>
          <Button variant="destructive" size="sm" onClick={() => setClearOpen(true)}>
            <Eraser className="size-4" />
            {t("settings.clearData")}
          </Button>
        </div>
      </div>

      <ConfirmDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title={t("settings.clearData")}
        description={t("settings.clearDataHint")}
        cancelLabel={t("cancel")}
        actionLabel={t("delete")}
        onConfirm={() => void clearData()}
      />
    </div>
  );
}

