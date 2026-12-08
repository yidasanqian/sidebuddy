export type SyncEvent =
  | { type: "conversations-changed" }
  | { type: "conversation-updated"; id: string };

const CHANNEL_NAME = "sidebuddy:sync";

export function createSyncChannel(): BroadcastChannel | null {
  if (typeof BroadcastChannel === "undefined") return null;
  return new BroadcastChannel(CHANNEL_NAME);
}

export function broadcastSync(event: SyncEvent): void {
  const channel = createSyncChannel();
  if (!channel) return;
  channel.postMessage(event);
  channel.close();
}

