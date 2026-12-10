import type { ProviderProfile } from "../../types/chat";

export function getProfileModels(profile: ProviderProfile): string[] {
  const models = [profile.model, ...(profile.models ?? [])]
    .map((model) => model.trim())
    .filter(Boolean);
  return [...new Set(models)];
}

export function getModelLabel(model: string, labels?: ProviderProfile["modelLabels"]): string {
  if (!labels || !Object.hasOwn(labels, model)) return model;
  const label = labels[model];
  return typeof label === "string" ? label.trim() || model : model;
}

export function resolveActiveSelection(
  profiles: ProviderProfile[],
  activeProfileId: string | null,
  activeModel: string | null,
): { profile: ProviderProfile; model: string } | null {
  const profile =
    profiles.find((item) => item.id === activeProfileId) ?? profiles[0] ?? null;
  if (!profile) return null;

  const models = getProfileModels(profile);
  const model = activeModel && models.includes(activeModel) ? activeModel : profile.model;
  return { profile, model };
}
