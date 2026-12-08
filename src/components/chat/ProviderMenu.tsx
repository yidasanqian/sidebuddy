import { useTranslation } from "react-i18next";
import { ChevronDown, Cpu, Settings2 } from "lucide-react";
import { useSettingsStore } from "../../stores/settings";
import { useChatStore } from "../../stores/chat";
import { openSettingsPage } from "../../lib/open-settings";
import { Button } from "../ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

export function ProviderMenu() {
  const { t } = useTranslation();
  const profiles = useSettingsStore((state) => state.profiles);
  const activeProfileId = useSettingsStore((state) => state.settings.activeProfileId);
  const setProvider = useChatStore((state) => state.setProvider);
  const active = profiles.find((profile) => profile.id === activeProfileId) ?? profiles[0];

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" className="max-w-44 justify-start px-2 text-xs">
          <Cpu className="size-3.5 shrink-0" />
          <span className="truncate">{active ? active.name : t("chat.noProvider")}</span>
          <ChevronDown className="size-3 shrink-0 opacity-60" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>{t("chat.selectProvider")}</DropdownMenuLabel>
        {profiles.map((profile) => (
          <DropdownMenuItem
            key={profile.id}
            checked={profile.id === active?.id}
            onSelect={() => void setProvider(profile.id)}
          >
            <span className="min-w-0">
              <span className="block truncate">{profile.name}</span>
              <span className="block truncate text-[11px] text-slate-400">
                {profile.protocol} · {profile.model}
              </span>
            </span>
          </DropdownMenuItem>
        ))}
        {profiles.length === 0 ? (
          <DropdownMenuItem onSelect={() => void openSettingsPage()}>
            <Settings2 className="size-3.5" />
            {t("chat.openSettings")}
          </DropdownMenuItem>
        ) : (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => void openSettingsPage()}>
              <Settings2 className="size-3.5" />
              {t("settingsLabel")}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

