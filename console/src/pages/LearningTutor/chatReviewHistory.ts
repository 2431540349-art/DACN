import { chatApi } from "../../api/modules/chat";
import type { ChatReviewQuestion } from "../../api/modules/learningTutor";
import type { ChatSpec, Message } from "../../api/types/chat";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function chatQuestionDay(value: string): string | null {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-");
}

function messageText(content: unknown): string {
  if (typeof content === "string") return content.trim();
  if (!Array.isArray(content)) return "";
  return content
    .filter(
      (block): block is Record<string, unknown> =>
        isRecord(block) && block.type === "text" && typeof block.text === "string",
    )
    .map((block) => block.text as string)
    .join("\n")
    .trim();
}

function messageMetadata(message: Message): Record<string, unknown> {
  return isRecord(message.metadata) ? message.metadata : {};
}

export async function collectChatHistoryQuestions(): Promise<
  ChatReviewQuestion[]
> {
  const chats = await chatApi.listChats({ include_app_owned: false });
  const relevantChats = chats.filter(
    (chat: ChatSpec) =>
      !chat.source || chat.source === "chat",
  );
  const questions: ChatReviewQuestion[] = [];

  for (const chat of relevantChats) {
    const history = await chatApi.getChat(chat.id, {
      include_app_owned: false,
    });
    history.messages.forEach((message, index) => {
      if (message.role !== "user") return;
      const question = messageText(message.content);
      const metadata = messageMetadata(message);
      const askedAt =
        typeof metadata.timestamp === "string" ? metadata.timestamp : "";
      if (!question || !askedAt || !chatQuestionDay(askedAt)) return;

      const originalId = metadata.original_id;
      const displayedId = message.id;
      const messageId =
        typeof originalId === "string" && originalId
          ? originalId
          : typeof displayedId === "string" && displayedId
            ? displayedId
            : String(index);
      questions.push({
        chat_id: chat.id,
        message_id: messageId,
        asked_at: askedAt,
        question: question.slice(0, 10000),
      });
    });
  }

  return questions.sort(
    (left, right) =>
      new Date(right.asked_at).getTime() - new Date(left.asked_at).getTime(),
  );
}
