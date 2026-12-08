import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import {
  addMessage,
  clearAllConversations,
  createConversation,
  deleteConversation,
  getConversation,
  listConversations,
  listMessages,
  updateConversation,
} from "../../src/lib/storage/conversations";
import { deleteSideBuddyDb } from "../../src/lib/storage/db";

describe("conversation repository", () => {
  beforeEach(async () => {
    await deleteSideBuddyDb();
    await clearAllConversations();
  });

  it("creates, lists and updates conversations", async () => {
    const conversation = await createConversation({
      title: "First chat",
      profileId: "p1",
      model: "model",
    });
    expect((await listConversations())[0]?.title).toBe("First chat");

    await updateConversation(conversation.id, { title: "Renamed" });
    expect((await getConversation(conversation.id))?.title).toBe("Renamed");
  });

  it("stores messages and deletes them with the conversation", async () => {
    const conversation = await createConversation({
      title: "Chat",
      profileId: null,
      model: null,
    });
    await addMessage({
      id: "m1",
      conversationId: conversation.id,
      role: "user",
      content: "hello",
      status: "complete",
      createdAt: 1,
    });
    await addMessage({
      id: "m2",
      conversationId: conversation.id,
      role: "assistant",
      content: "hi",
      status: "complete",
      createdAt: 2,
    });
    expect((await listMessages(conversation.id)).map((message) => message.content)).toEqual([
      "hello",
      "hi",
    ]);

    await deleteConversation(conversation.id);
    expect(await listMessages(conversation.id)).toEqual([]);
    expect(await getConversation(conversation.id)).toBeUndefined();
  });
});

