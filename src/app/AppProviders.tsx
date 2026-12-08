import { useEffect, type ReactNode } from "react";
import { I18nextProvider } from "react-i18next";
import { Toaster } from "sonner";
import i18n from "../lib/i18n";
import { applyTheme, watchSystemTheme } from "../lib/theme";
import { useSettingsStore } from "../stores/settings";
import { TooltipProvider } from "../components/ui/tooltip";

export function AppProviders({ children }: { children: ReactNode }) {
  const settings = useSettingsStore((state) => state.settings);
  const initialize = useSettingsStore((state) => state.initialize);

  useEffect(() => {
    void initialize();
  }, [initialize]);

  useEffect(() => {
    void i18n.changeLanguage(settings.language);
    document.documentElement.lang = settings.language;
    applyTheme(settings.theme);
    return watchSystemTheme(settings.theme, () => applyTheme(settings.theme));
  }, [settings.language, settings.theme]);

  return (
    <I18nextProvider i18n={i18n}>
      <TooltipProvider delayDuration={350}>
        {children}
        <Toaster
          position="top-center"
          richColors
          theme={settings.theme === "system" ? "system" : settings.theme}
          toastOptions={{ className: "text-sm" }}
        />
      </TooltipProvider>
    </I18nextProvider>
  );
}

