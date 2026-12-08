import { create } from "zustand";
import { DEFAULT_SETTINGS } from "../lib/constants";
import {
  deleteProfile as deleteProfileStorage,
  getProfiles,
  setActiveProfile as setActiveProfileStorage,
} from "../lib/storage/profiles";
import { getSettings, updateSettings } from "../lib/storage/settings";
import { getCustomPrompts } from "../lib/storage/prompts";
import type { AppSettings, PromptTemplate, ProviderProfile } from "../types/chat";

type SettingsState = {
  settings: AppSettings;
  profiles: ProviderProfile[];
  customPrompts: PromptTemplate[];
  initialized: boolean;
  initialize: () => Promise<void>;
  refreshProfiles: () => Promise<void>;
  refreshPrompts: () => Promise<void>;
  update: (patch: Partial<AppSettings>) => Promise<void>;
  setActiveProfile: (profileId: string | null) => Promise<void>;
  deleteProfile: (profileId: string) => Promise<void>;
  resetLocalState: () => Promise<void>;
};

export const useSettingsStore = create<SettingsState>((set, get) => ({
  settings: DEFAULT_SETTINGS,
  profiles: [],
  customPrompts: [],
  initialized: false,

  initialize: async () => {
    if (get().initialized) return;
    const [settings, profiles, customPrompts] = await Promise.all([
      getSettings(),
      getProfiles(),
      getCustomPrompts(),
    ]);
    let activeProfileId = settings.activeProfileId;
    if (activeProfileId && !profiles.some((profile) => profile.id === activeProfileId)) {
      activeProfileId = profiles[0]?.id ?? null;
    }
    if (!activeProfileId && profiles[0]) {
      activeProfileId = profiles[0].id;
    }
    const nextSettings =
      activeProfileId === settings.activeProfileId
        ? settings
        : await updateSettings({ activeProfileId });
    set({
      settings: nextSettings,
      profiles,
      customPrompts,
      initialized: true,
    });
  },

  refreshProfiles: async () => {
    const [profiles, settings] = await Promise.all([getProfiles(), getSettings()]);
    set({ profiles, settings });
  },

  refreshPrompts: async () => {
    set({ customPrompts: await getCustomPrompts() });
  },

  update: async (patch) => {
    set({ settings: await updateSettings(patch) });
  },

  setActiveProfile: async (profileId) => {
    await setActiveProfileStorage(profileId);
    set({ settings: { ...get().settings, activeProfileId: profileId } });
  },

  deleteProfile: async (profileId) => {
    const profiles = await deleteProfileStorage(profileId);
    const settings = await getSettings();
    set({ profiles, settings });
  },

  resetLocalState: async () => {
    set({
      settings: DEFAULT_SETTINGS,
      profiles: [],
      customPrompts: [],
      initialized: false,
    });
  },
}));

