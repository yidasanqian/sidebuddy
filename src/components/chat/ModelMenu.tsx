import { useTranslation } from "react-i18next";
import { ChevronDown, Cpu, Settings2 } from "lucide-react";
import { getModelLabel, getProfileModels, resolveActiveSelection } from "../../lib/ai/selection";
import { openSettingsPage } from "../../lib/open-settings";
import type { ReasoningEffort } from "../../types/chat";
import { useChatStore } from "../../stores/chat";
import { useSettingsStore } from "../../stores/settings";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

const REASONING_OPTIONS: ReasoningEffort[] = [
  "provider-default",
  "none",
  "low",
  "medium",
  "high",
  "max",
];

export function ModelMenu() {
  const { t } = useTranslation();
  const profiles = useSettingsStore((state) => state.profiles);
  const settings = useSettingsStore((state) => state.settings);
  const setModel = useChatStore((state) => state.setModel);
  const setReasoning = useChatStore((state) => state.setReasoning);
  const selection = resolveActiveSelection(
    profiles,
    settings.activeProfileId,
    settings.activeModel,
  );

  const reasoningLabel = (effort: ReasoningEffort) => {
    switch (effort) {
      case "provider-default":
        return t("chat.reasoningDefault");
      case "none":
        return t("chat.reasoningNone");
      case "low":
        return t("chat.reasoningLow");
      case "medium":
        return t("chat.reasoningMedium");
      case "high":
        return t("chat.reasoningHigh");
      case "max":
        return t("chat.reasoningMax");
    }
  };

  const modelOptions = profiles.flatMap((profile) =>
    getProfileModels(profile).map((model) => ({ profile, model })),
  );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="h-8 max-w-60 justify-start gap-1.5 px-2 text-xs"
          title={selection?.model}
        >
          <Cpu className="size-3.5 shrink-0" />
          <span className="truncate">
            {selection
              ? `${getModelLabel(selection.model, selection.profile.modelLabels)} · ${selection.profile.name}`
              : t("chat.noProvider")}
          </span>
          {settings.reasoning !== "provider-default" ? (
            <span className="shrink-0 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-300">
              {reasoningLabel(settings.reasoning)}
            </span>
          ) : null}
          <ChevronDown className="size-3 shrink-0 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="max-h-[70vh] w-80 overflow-y-auto">
        <DropdownMenuLabel>{t("model")}</DropdownMenuLabel>
        {modelOptions.map(({ profile, model }) => (
          <DropdownMenuItem
            key={`${profile.id}:${model}`}
            title={model}
            checked={selection?.profile.id === profile.id && selection.model === model}
            onSelect={() => void setModel(profile.id, model)}
          >
            <span className="block min-w-0 truncate">
              {getModelLabel(model, profile.modelLabels)}
              <span className="text-slate-400"> · {profile.name}</span>
            </span>
          </DropdownMenuItem>
        ))}
        {modelOptions.length === 0 ? (
          <DropdownMenuItem disabled>{t("chat.noProvider")}</DropdownMenuItem>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuLabel>{t("chat.reasoningLevel")}</DropdownMenuLabel>
        {REASONING_OPTIONS.map((effort) => (
          <DropdownMenuItem
            key={effort}
            checked={settings.reasoning === effort}
            onSelect={() => void setReasoning(effort)}
          >
            {reasoningLabel(effort)}
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void openSettingsPage()}>
          <Settings2 className="size-3.5" />
          {t("settingsLabel")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
