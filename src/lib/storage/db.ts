import { deleteDB, openDB, type DBSchema, type IDBPDatabase } from "idb";
import { DB_NAME } from "../constants";
import type { ChatMessage, Conversation } from "../../types/chat";

export interface SideBuddyDb extends DBSchema {
  conversations: {
    key: string;
    value: Conversation;
    indexes: {
      "by-updatedAt": number;
    };
  };
  messages: {
    key: string;
    value: ChatMessage;
    indexes: {
      "by-conversation": string;
      "by-conversation-createdAt": [string, number];
    };
  };
}

let dbPromise: Promise<IDBPDatabase<SideBuddyDb>> | null = null;

export function getDb(): Promise<IDBPDatabase<SideBuddyDb>> {
  if (!dbPromise) {
    dbPromise = openDB<SideBuddyDb>(DB_NAME, 1, {
      upgrade(db) {
        const conversations = db.createObjectStore("conversations", { keyPath: "id" });
        conversations.createIndex("by-updatedAt", "updatedAt");

        const messages = db.createObjectStore("messages", { keyPath: "id" });
        messages.createIndex("by-conversation", "conversationId");
        messages.createIndex("by-conversation-createdAt", ["conversationId", "createdAt"]);
      },
    });
  }
  return dbPromise;
}

export async function deleteSideBuddyDb(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise;
    db.close();
    dbPromise = null;
  }
  await deleteDB(DB_NAME);
}

