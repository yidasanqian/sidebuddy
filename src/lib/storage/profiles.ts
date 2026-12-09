import { STORAGE_KEYS } from "../constants";
import type { ProviderProfile } from "../../types/chat";
import { getSettings, updateSettings } from "./settings";
import { deleteSecret } from "./secrets";

export async function getProfiles(): Promise<ProviderProfile[]> {
  const stored = await chrome.storage.local.get(STORAGE_KEYS.profiles);
  const value = stored[STORAGE_KEYS.profiles];
  if (!Array.isArray(value)) return [];
  return (value as ProviderProfile[]).map((profile) => {
    const models = Array.isArray(profile.models)
      ? profile.models.filter((model): model is string => typeof model === "string" && Boolean(model.trim()))
      : [];
    return {
      ...profile,
      protocol: profile.protocol ?? "openai",
      models: models.length > 0 ? models : profile.model ? [profile.model] : [],
    };
  });
}

export async function saveProfiles(profiles: ProviderProfile[]): Promise<void> {
  await chrome.storage.local.set({ [STORAGE_KEYS.profiles]: profiles });
}

export async function upsertProfile(profile: ProviderProfile): Promise<ProviderProfile[]> {
  const profiles = await getProfiles();
  const index = profiles.findIndex((item) => item.id === profile.id);
  const next = [...profiles];
  if (index >= 0) next[index] = profile;
  else next.push(profile);
  await saveProfiles(next);
  return next;
}

export async function deleteProfile(profileId: string): Promise<ProviderProfile[]> {
  const profiles = await getProfiles();
  const next = profiles.filter((profile) => profile.id !== profileId);
  await saveProfiles(next);
  await deleteSecret(profileId);

  const settings = await getSettings();
  if (settings.activeProfileId === profileId) {
    await updateSettings({
      activeProfileId: next[0]?.id ?? null,
      activeModel: next[0]?.model ?? null,
    });
  }
  return next;
}

export async function setActiveProfile(profileId: string | null): Promise<void> {
  await updateSettings({ activeProfileId: profileId });
}

