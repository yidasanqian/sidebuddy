import { useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "sonner";
import {
  getTelemetryStatus,
  setTelemetryConsent,
  TELEMETRY_STORAGE_KEY,
  telemetryWebsiteId,
  type TelemetryStatus,
} from "../../lib/telemetry";
import { Button } from "../ui/button";
import { Switch } from "../ui/switch";

export function TelemetrySettings({ notice = false }: { notice?: boolean }) {
  const { t } = useTranslation();
  const id = useId();
  const [status, setStatus] = useState<TelemetryStatus | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!telemetryWebsiteId) return;
    const refresh = () => { void getTelemetryStatus().then(setStatus).catch(() => undefined); };
    const onStorageChange = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === "local" && TELEMETRY_STORAGE_KEY in changes) refresh();
    };
    refresh();
    chrome.storage.onChanged.addListener(onStorageChange);
    chrome.permissions.onRemoved.addListener(refresh);
    return () => {
      chrome.storage.onChanged.removeListener(onStorageChange);
      chrome.permissions.onRemoved.removeListener(refresh);
    };
  }, []);
  if (!telemetryWebsiteId || !status || (notice && status.decided)) return null;

  const changeConsent = async (enabled: boolean) => {
    setBusy(true);
    try {
      const next = await setTelemetryConsent(enabled);
      setStatus(next);
      if (enabled && !next.enabled) toast.error(t("settings.telemetryPermissionDenied"));
    } catch {
      toast.error(t("settings.telemetryUpdateFailed"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mb-5 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-700 dark:bg-slate-900" aria-labelledby={`${id}-title`}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id={`${id}-title`} className="text-sm font-semibold">{t("settings.telemetryTitle")}</h2>
          <p id={`${id}-description`} className="mt-1 text-sm leading-6 text-slate-500 dark:text-slate-400">
            {t("settings.telemetryBody")} {notice && t("settings.telemetryOptOut")}
          </p>
        </div>
        {!notice && (
          <Switch
            aria-labelledby={`${id}-title`}
            aria-describedby={`${id}-description`}
            checked={status.enabled}
            disabled={busy}
            onCheckedChange={(enabled) => void changeConsent(enabled)}
          />
        )}
      </div>
      {notice && <div className="mt-4 flex flex-wrap gap-3">
        <Button disabled={busy} onClick={() => void changeConsent(true)}>{t("settings.telemetryEnable")}</Button>
        <Button variant="outline" disabled={busy} onClick={() => void changeConsent(false)}>{t("settings.telemetryDecline")}</Button>
      </div>}
    </section>
  );
}
