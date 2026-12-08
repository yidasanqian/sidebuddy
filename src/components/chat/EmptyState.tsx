import { useTranslation } from "react-i18next";
import { ArrowRight, Globe2, Settings2, Sparkles } from "lucide-react";
import { pagePrompt } from "../../lib/ai/prompt";
import { openSettingsPage } from "../../lib/open-settings";
import { useChatStore } from "../../stores/chat";
import { useSettingsStore } from "../../stores/settings";
import { Button } from "../ui/button";

export function EmptyState() {
  const { t } = useTranslation();
  const profiles = useSettingsStore((state) => state.profiles);
  const language = useSettingsStore((state) => state.settings.language);
  const setDraft = useChatStore((state) => state.setDraft);
  const setPageContextEnabled = useChatStore((state) => state.setPageContextEnabled);

  if (profiles.length === 0) {
    return (
      <div className="mx-auto flex max-w-sm flex-col items-center px-6 py-16 text-center">
        <div className="mb-5 grid size-14 place-items-center rounded-2xl bg-buddy-100 text-buddy-700 dark:bg-buddy-950 dark:text-buddy-200">
          <Sparkles className="size-6" />
        </div>
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          {t("chat.setupTitle")}
        </h2>
        <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
          {t("chat.setupDescription")}
        </p>
        <Button className="mt-5" onClick={() => void openSettingsPage()}>
          <Settings2 className="size-4" />
          {t("chat.openSettings")}
        </Button>
      </div>
    );
  }

  const summarizePage = async () => {
    await setPageContextEnabled(true);
    setDraft(pagePrompt(language));
    useChatStore.setState((state) => ({ focusNonce: state.focusNonce + 1 }));
  };

  return (
    <div className="mx-auto flex max-w-sm flex-col items-center px-6 py-16 text-center">
      <div className="mb-5 grid size-14 place-items-center rounded-2xl bg-buddy-100 text-buddy-700 dark:bg-buddy-950 dark:text-buddy-200">
        <Globe2 className="size-6" />
      </div>
      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
        {t("chat.emptyTitle")}
      </h2>
      <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">
        {t("chat.emptyDescription")}
      </p>
      <Button variant="outline" className="mt-5" onClick={() => void summarizePage()}>
        {t("chat.quickSummarizePage")}
        <ArrowRight className="size-3.5" />
      </Button>
    </div>
  );
}

