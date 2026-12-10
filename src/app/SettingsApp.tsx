import { useTranslation } from "react-i18next";
import { Cpu, MessageSquareText, ShieldCheck, SlidersHorizontal } from "lucide-react";
import { useSettingsStore } from "../stores/settings";
import { BrandMark } from "../components/ui/brand-mark";
import { Spinner } from "../components/ui/spinner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "../components/ui/tabs";
import { ModelsSection } from "../components/settings/ModelsSection";
import { GeneralSection } from "../components/settings/GeneralSection";
import { PromptsSection } from "../components/settings/PromptsSection";
import { PrivacySection } from "../components/settings/PrivacySection";
import { TelemetrySettings } from "../components/settings/TelemetrySettings";

export function SettingsApp() {
  const { t } = useTranslation();
  const initialized = useSettingsStore((state) => state.initialized);

  if (!initialized) {
    return (
      <div className="grid min-h-screen place-items-center bg-slate-50 text-slate-500 dark:bg-slate-950 dark:text-slate-400">
        <div className="flex items-center gap-2 text-sm">
          <Spinner />
          {t("loading")}
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Tabs
        defaultValue="models"
        orientation="vertical"
        className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-8 md:flex-row md:px-8"
      >
        <aside className="md:w-56 md:shrink-0">
          <div className="mb-6 flex items-center gap-3">
            <BrandMark className="size-10 shrink-0" />
            <div>
              <p className="text-sm font-semibold">{t("appName")}</p>
              <p className="text-[11px] text-slate-400">{t("tagline")}</p>
            </div>
          </div>

          <div className="md:sticky md:top-8">
            <TabsList className="flex-row gap-1 overflow-x-auto pb-1 md:flex-col md:overflow-visible md:pb-0">
              <TabsTrigger value="models">
                <Cpu className="size-4" />
                {t("settings.navModels")}
              </TabsTrigger>
              <TabsTrigger value="general">
                <SlidersHorizontal className="size-4" />
                {t("settings.navGeneral")}
              </TabsTrigger>
              <TabsTrigger value="prompts">
                <MessageSquareText className="size-4" />
                {t("settings.navPrompts")}
              </TabsTrigger>
              <TabsTrigger value="privacy">
                <ShieldCheck className="size-4" />
                {t("settings.navPrivacy")}
              </TabsTrigger>
            </TabsList>
            <div className="mt-6 hidden md:block">
              <p className="text-xs leading-5 text-slate-400">{t("settings.subtitle")}</p>
            </div>
          </div>
        </aside>

        <main className="min-w-0 flex-1">
          <header className="mb-6">
            <h1 className="text-2xl font-semibold tracking-tight">{t("settings.title")}</h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {t("settings.subtitle")}
            </p>
          </header>
          <TabsContent value="models">
            <TelemetrySettings notice />
            <ModelsSection />
          </TabsContent>
          <TabsContent value="general">
            <GeneralSection />
          </TabsContent>
          <TabsContent value="prompts">
            <PromptsSection />
          </TabsContent>
          <TabsContent value="privacy">
            <PrivacySection />
          </TabsContent>
        </main>
      </Tabs>
    </div>
  );
}

