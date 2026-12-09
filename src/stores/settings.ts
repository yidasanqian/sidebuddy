import { create } from "zustand";
import { DEFAULT_SETTINGS } from "../lib/constants";
import { resolveActiveSelection } from "../lib/ai/selection";
import {
  deleteProfile as deleteProfileStorage,
  getProfiles,
} from "../lib/storage/profiles";
import { getSettings, updateSettings } from "../lib/storage/settings";
import { getCustomPrompts } from "../lib/storage/prompts";
import type {
  AppSettings,
  PromptTemplate,
  ProviderProfile,
  ReasoningEffort,
} from "../types/chat";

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
  setActiveModel: (profileId: string, model: string) => Promise<void>;
  setReasoning: (reasoning: ReasoningEffort) => Promise<void>;
  deleteProfile: (profileId: string) => Promise<void>;
  resetLocalState: () => Promise<void>;
};

async function normalizeActiveSelection(
  settings: AppSettings,
  profiles: ProviderProfile[],
): Promise<AppSettings> {
  const selection = resolveActiveSelection(
    profiles,
    settings.activeProfileId,
    settings.activeModel,
  );
  const activeProfileId = selection?.profile.id ?? null;
  const activeModel = selection?.model ?? null;
  if (
    activeProfileId === settings.activeProfileId &&
    activeModel === settings.activeModel
  ) {
    return settings;
  }
  return updateSettings({ activeProfileId, activeModel });
}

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
    const nextSettings = await normalizeActiveSelection(settings, profiles);
    set({
      settings: nextSettings,
      profiles,
      customPrompts,
      initialized: true,
    });
  },

  refreshProfiles: async () => {
    const [profiles, settings] = await Promise.all([getProfiles(), getSettings()]);
    set({ profiles, settings: await normalizeActiveSelection(settings, profiles) });
  },

  refreshPrompts: async () => {
    set({ customPrompts: await getCustomPrompts() });
  },

  update: async (patch) => {
    set({ settings: await updateSettings(patch) });
  },

  setActiveProfile: async (profileId) => {
    const profile = get().profiles.find((item) => item.id === profileId);
    const settings = await updateSettings({
      activeProfileId: profileId,
      activeModel: profile?.model ?? null,
    });
    set({ settings });
  },

  setActiveModel: async (profileId, model) => {
    const settings = await updateSettings({
      activeProfileId: profileId,
      activeModel: model,
    });
    set({ settings });
  },

  setReasoning: async (reasoning) => {
    const settings = await updateSettings({ reasoning });
    set({ settings });
  },

  deleteProfile: async (profileId) => {
    const profiles = await deleteProfileStorage(profileId);
    const settings = await getSettings();
    set({ profiles, settings: await normalizeActiveSelection(settings, profiles) });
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

