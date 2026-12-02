import { beforeEach, describe, expect, it, vi } from "vitest";
import { chatApi } from "../../api/modules/chat";
import type { ChatHistory, ChatSpec } from "../../api/types/chat";
import { collectChatHistoryQuestions } from "./chatReviewHistory";

vi.mock("../../api/modules/chat", () => ({
  chatApi: {
    listChats: vi.fn(),
    getChat: vi.fn(),
  },
}));

function localDay(value: Date): string {
  return [
    value.getFullYear(),
    String(value.getMonth() + 1).padStart(2, "0"),
    String(value.getDate()).padStart(2, "0"),
  ].join("-");
}

function chatSpec(id: string, updatedAt: string): ChatSpec {
  return {
    id,
    session_id: id,
    user_id: "default",
    channel: "console",
    created_at: updatedAt,
    updated_at: updatedAt,
    source: "chat",
  };
}

describe("collectChatHistoryQuestions", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("collects user searches from all regular chat sessions, newest first", async () => {
    const now = new Date();
    const day = localDay(now);
    const todayTimestamp = new Date(
      `${day}T10:00:00`,
    ).toISOString();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    vi.mocked(chatApi.listChats).mockResolvedValue([
      chatSpec("today", todayTimestamp),
      chatSpec("yesterday", yesterday.toISOString()),
      { ...chatSpec("cron", todayTimestamp), source: "cron" },
    ]);
    vi.mocked(chatApi.getChat)
      .mockResolvedValueOnce({
        messages: [
          {
            id: "display-id",
            role: "user",
            content: [{ type: "text", text: "Giải thích định luật Newton" }],
            metadata: {
              original_id: "stable-message-id",
              timestamp: todayTimestamp,
            },
          },
          {
            id: "assistant-id",
            role: "assistant",
            content: [{ type: "text", text: "Đây là câu trả lời" }],
            metadata: { timestamp: todayTimestamp },
          },
        ],
      } satisfies ChatHistory)
      .mockResolvedValueOnce({
        messages: [
          {
            id: "old-message-id",
            role: "user",
            content: "Câu hỏi từ hôm qua",
            metadata: {
              original_id: "old-message-id",
              timestamp: yesterday.toISOString(),
            },
          },
        ],
      } satisfies ChatHistory);

    const questions = await collectChatHistoryQuestions();

    expect(chatApi.getChat).toHaveBeenCalledTimes(2);
    expect(questions).toEqual([
      {
        chat_id: "today",
        message_id: "stable-message-id",
        asked_at: todayTimestamp,
        question: "Giải thích định luật Newton",
      },
      {
        chat_id: "yesterday",
        message_id: "old-message-id",
        asked_at: yesterday.toISOString(),
        question: "Câu hỏi từ hôm qua",
      },
    ]);
  });
});
