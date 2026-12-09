import { broadcastSync } from "../sync";
import { createId, now } from "../utils";
import type { ChatMessage, Conversation, ReasoningEffort } from "../../types/chat";
import { getDb } from "./db";

export async function listConversations(): Promise<Conversation[]> {
  const db = await getDb();
  const conversations = await db.getAllFromIndex("conversations", "by-updatedAt");
  return conversations.reverse();
}

export async function getConversation(id: string): Promise<Conversation | undefined> {
  const db = await getDb();
  return db.get("conversations", id);
}

export async function createConversation(input: {
  title: string;
  profileId: string | null;
  model: string | null;
  reasoning?: ReasoningEffort;
  pageContextEnabled?: boolean;
}): Promise<Conversation> {
  const timestamp = now();
  const conversation: Conversation = {
    id: createId(),
    title: input.title.trim() || "New chat",
    profileId: input.profileId,
    model: input.model,
    reasoning: input.reasoning,
    pageContextEnabled: input.pageContextEnabled ?? false,
    createdAt: timestamp,
    updatedAt: timestamp,
  };
  const db = await getDb();
  await db.put("conversations", conversation);
  broadcastSync({ type: "conversations-changed" });
  return conversation;
}

export async function updateConversation(
  id: string,
  patch: Partial<Omit<Conversation, "id" | "createdAt">>,
): Promise<Conversation | undefined> {
  const db = await getDb();
  const current = await db.get("conversations", id);
  if (!current) return undefined;
  const next: Conversation = {
    ...current,
    ...patch,
    id: current.id,
    createdAt: current.createdAt,
    updatedAt: now(),
  };
  await db.put("conversations", next);
  broadcastSync({ type: "conversation-updated", id });
  return next;
}

export async function deleteConversation(id: string): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(["conversations", "messages"], "readwrite");
  const messageKeys = await tx.objectStore("messages").index("by-conversation").getAllKeys(id);
  await Promise.all(messageKeys.map((key) => tx.objectStore("messages").delete(key)));
  await tx.objectStore("conversations").delete(id);
  await tx.done;
  broadcastSync({ type: "conversations-changed" });
}

export async function listMessages(conversationId: string): Promise<ChatMessage[]> {
  const db = await getDb();
  const messages = await db.getAllFromIndex(
    "messages",
    "by-conversation",
    conversationId,
  );
  return messages.sort((a, b) => a.createdAt - b.createdAt);
}

export async function addMessage(message: ChatMessage): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(["conversations", "messages"], "readwrite");
  await tx.objectStore("messages").put(message);
  const conversation = await tx.objectStore("conversations").get(message.conversationId);
  if (conversation) {
    await tx.objectStore("conversations").put({
      ...conversation,
      updatedAt: message.createdAt,
    });
  }
  await tx.done;
  broadcastSync({ type: "conversation-updated", id: message.conversationId });
}

export async function updateMessage(
  id: string,
  patch: Partial<Omit<ChatMessage, "id" | "conversationId" | "createdAt">>,
): Promise<ChatMessage | undefined> {
  const db = await getDb();
  const current = await db.get("messages", id);
  if (!current) return undefined;
  const next: ChatMessage = {
    ...current,
    ...patch,
    id: current.id,
    conversationId: current.conversationId,
    createdAt: current.createdAt,
  };
  await db.put("messages", next);
  await updateConversationTimestamp(current.conversationId);
  broadcastSync({ type: "conversation-updated", id: current.conversationId });
  return next;
}

async function updateConversationTimestamp(conversationId: string): Promise<void> {
  const db = await getDb();
  const conversation = await db.get("conversations", conversationId);
  if (!conversation) return;
  await db.put("conversations", { ...conversation, updatedAt: now() });
}

export async function deleteMessage(id: string): Promise<void> {
  const db = await getDb();
  const message = await db.get("messages", id);
  if (!message) return;
  await db.delete("messages", id);
  broadcastSync({ type: "conversation-updated", id: message.conversationId });
}

export async function clearAllConversations(): Promise<void> {
  const db = await getDb();
  await Promise.all([db.clear("conversations"), db.clear("messages")]);
  broadcastSync({ type: "conversations-changed" });
}

export async function markStaleStreamingMessages(
  streamOwner?: string,
): Promise<void> {
  const db = await getDb();
  const messages = await db.getAll("messages");
  const stale = messages.filter(
    (message) =>
      message.status === "streaming" &&
      (streamOwner === undefined || message.streamOwner === streamOwner),
  );
  await Promise.all(
    stale.map((message) =>
      db.put("messages", {
        ...message,
        status: "stopped",
        error: "Interrupted before completion",
        streamOwner: undefined,
      }),
    ),
  );
}

