import { useTranslation } from "react-i18next";
import { ExternalLink, ShieldCheck } from "lucide-react";
import { TelemetrySettings } from "./TelemetrySettings";

export function PrivacySection() {
  const { t } = useTranslation();
  const version = chrome.runtime.getManifest().version;

  return (
    <div className="space-y-5">
      <TelemetrySettings />
      <div>
        <h2 className="text-lg font-semibold text-slate-900 dark:text-slate-100">
          {t("settings.privacyTitle")}
        </h2>
        <p className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">
          {t("settings.privacyBody")}
        </p>
      </div>

      <div className="rounded-2xl border border-buddy-200 bg-buddy-50/60 p-5 dark:border-buddy-900 dark:bg-buddy-950/40">
        <div className="flex gap-3">
          <ShieldCheck className="mt-0.5 size-5 shrink-0 text-buddy-600 dark:text-buddy-300" />
          <div className="space-y-2 text-sm leading-6 text-buddy-900 dark:text-buddy-100">
            <p>{t("settings.privacyKeys")}</p>
            <p>{t("settings.remoteCode")}</p>
            <p>{t("settings.permissions")}</p>
          </div>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-900">
          <p className="text-xs text-slate-400">{t("version")}</p>
          <p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-200">{version}</p>
        </div>
        <a
          href="https://github.com/yidasanqian/sidebuddy"
          target="_blank"
          rel="noreferrer"
          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700 transition hover:border-buddy-300 hover:text-buddy-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:border-buddy-700 dark:hover:text-buddy-200"
        >
          {t("settings.repo")}
          <ExternalLink className="size-4" />
        </a>
      </div>
    </div>
  );
}

