import { PENDING_ACTION_TTL_MS, STORAGE_KEYS } from "../constants";
import type { PendingAction } from "../../types/chat";

const PENDING_ACTION_PREFIX = `${STORAGE_KEYS.pendingAction}:`;

export function pendingActionStorageKey(consumerId: string): string {
  return `${PENDING_ACTION_PREFIX}${consumerId}`;
}

export async function setPendingAction(
  consumerId: string,
  action: PendingAction,
): Promise<void> {
  await chrome.storage.session.set({
    [pendingActionStorageKey(consumerId)]: action,
  });
}

export async function getPendingAction(
  consumerId: string,
): Promise<PendingAction | null> {
  const key = pendingActionStorageKey(consumerId);
  const result = await chrome.storage.session.get(key);
  const action = result[key] as PendingAction | undefined;
  if (!action) return null;
  if (Date.now() - action.createdAt > PENDING_ACTION_TTL_MS) {
    await chrome.storage.session.remove(key);
    return null;
  }
  return action;
}

export async function clearPendingAction(consumerId: string): Promise<void> {
  await chrome.storage.session.remove(pendingActionStorageKey(consumerId));
}

export async function takePendingAction(
  consumerId: string,
): Promise<PendingAction | null> {
  const action = await getPendingAction(consumerId);
  if (action) await clearPendingAction(consumerId);
  return action;
}

export async function clearPendingActionsForTab(tabId: number): Promise<void> {
  const stored = await chrome.storage.session.get(null);
  const keys = Object.entries(stored)
    .filter(
      ([key, value]) =>
        key.startsWith(PENDING_ACTION_PREFIX) &&
        (value as PendingAction | undefined)?.tabId === tabId,
    )
    .map(([key]) => key);
  if (keys.length > 0) await chrome.storage.session.remove(keys);
}

