import { STORAGE_KEYS } from "../constants";
import type { KeyStorage, ProviderProfile } from "../../types/chat";

type SecretMap = Record<string, string>;

async function readMap(area: "local" | "session"): Promise<SecretMap> {
  const key = area === "local" ? STORAGE_KEYS.secretsLocal : STORAGE_KEYS.secretsSession;
  const storage = area === "local" ? chrome.storage.local : chrome.storage.session;
  const result = await storage.get(key);
  return (result[key] as SecretMap | undefined) ?? {};
}

async function writeMap(area: "local" | "session", map: SecretMap): Promise<void> {
  const key = area === "local" ? STORAGE_KEYS.secretsLocal : STORAGE_KEYS.secretsSession;
  const storage = area === "local" ? chrome.storage.local : chrome.storage.session;
  await storage.set({ [key]: map });
}

export async function saveSecret(
  profileId: string,
  apiKey: string,
  area: KeyStorage,
): Promise<void> {
  const local = await readMap("local");
  const session = await readMap("session");
  delete local[profileId];
  delete session[profileId];

  if (apiKey) {
    if (area === "local") local[profileId] = apiKey;
    else session[profileId] = apiKey;
  }

  await Promise.all([writeMap("local", local), writeMap("session", session)]);
}

export async function getSecret(profileId: string, area: KeyStorage): Promise<string | null> {
  const map = await readMap(area);
  return map[profileId] ?? null;
}

export async function getSecretForProfile(profile: ProviderProfile): Promise<string | null> {
  return getSecret(profile.id, profile.keyStorage);
}

export async function deleteSecret(profileId: string): Promise<void> {
  const local = await readMap("local");
  const session = await readMap("session");
  delete local[profileId];
  delete session[profileId];
  await Promise.all([writeMap("local", local), writeMap("session", session)]);
}

export async function clearAllSecrets(): Promise<void> {
  await Promise.all([writeMap("local", {}), writeMap("session", {})]);
}

export function maskSecret(apiKey: string): string {
  if (apiKey.length <= 8) return "••••••••";
  return `${apiKey.slice(0, 3)}…${apiKey.slice(-4)}`;
}

