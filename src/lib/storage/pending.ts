import { STORAGE_KEYS } from "../constants";
import type { PendingAction } from "../../types/chat";

export async function setPendingAction(action: PendingAction): Promise<void> {
  await chrome.storage.session.set({ [STORAGE_KEYS.pendingAction]: action });
}

export async function getPendingAction(): Promise<PendingAction | null> {
  const result = await chrome.storage.session.get(STORAGE_KEYS.pendingAction);
  return (result[STORAGE_KEYS.pendingAction] as PendingAction | undefined) ?? null;
}

export async function clearPendingAction(): Promise<void> {
  await chrome.storage.session.remove(STORAGE_KEYS.pendingAction);
}

export async function takePendingAction(): Promise<PendingAction | null> {
  const action = await getPendingAction();
  if (action) await clearPendingAction();
  return action;
}

