import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import LearningTutorPage from "./index";

const mocks = vi.hoisted(() => ({
  me: vi.fn(),
  materials: vi.fn(),
  history: vi.fn(),
  plans: vi.fn(),
  planStudyPacks: vi.fn(),
  progress: vi.fn(),
  syncReviewArticles: vi.fn(),
  collectChatHistoryQuestions: vi.fn(),
  createPlanStudyPack: vi.fn(),
  submitQuiz: vi.fn(),
}));

vi.mock("../../api/modules/learningTutor", () => ({
  learningTutorApi: {
    me: mocks.me,
    materials: mocks.materials,
    history: mocks.history,
    plans: mocks.plans,
    planStudyPacks: mocks.planStudyPacks,
    progress: mocks.progress,
    syncReviewArticles: mocks.syncReviewArticles,
    createPlanStudyPack: mocks.createPlanStudyPack,
    submitQuiz: mocks.submitQuiz,
  },
}));

vi.mock("./chatReviewHistory", () => ({
  chatQuestionDay: (value: string) => value.slice(0, 10),
  collectChatHistoryQuestions: mocks.collectChatHistoryQuestions,
}));

describe("LearningTutorPage review history", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.me.mockResolvedValue({
      id: "student-1",
      username: "student",
      created_at: 0,
    });
    mocks.materials.mockResolvedValue([]);
    mocks.history.mockResolvedValue([]);
    mocks.plans.mockResolvedValue([]);
    mocks.planStudyPacks.mockResolvedValue([]);
    mocks.progress.mockResolvedValue({ topics: [], recommendations: [] });
    mocks.collectChatHistoryQuestions.mockResolvedValue([
      {
        chat_id: "chat-1",
        message_id: "message-1",
        asked_at: "2026-11-12T10:00:00+07:00",
        question: "Quang hợp diễn ra như thế nào?",
      },
    ]);
    mocks.syncReviewArticles.mockResolvedValue({
      day: "2026-11-12",
      articles: [
        {
          id: "article-1",
          chat_id: "chat-1",
          message_id: "message-1",
          day: "2026-11-12",
          question: "Quang hợp diễn ra như thế nào?",
          article: "Bài đọc bách khoa",
          asked_at: 0,
          created_at: 0,
        },
      ],
    });
  });

  it("lists chat history and expands a generated review article on selection", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/learning/ask"]}>
        <Routes>
          <Route path="/learning/:tab" element={<LearningTutorPage />} />
        </Routes>
      </MemoryRouter>,
    );

    const searchItem = await screen.findByRole("button", {
      name: /Quang hợp diễn ra như thế nào/,
    });
    expect(screen.queryByText("Bài đọc bách khoa")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Hỏi gia sư" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Lời giải" })).toBeNull();
    expect(mocks.syncReviewArticles).not.toHaveBeenCalled();

    await user.click(searchItem);
    expect(await screen.findByText("Bài đọc bách khoa")).toBeTruthy();
    await waitFor(() => {
      expect(mocks.collectChatHistoryQuestions).toHaveBeenCalledTimes(1);
      expect(mocks.syncReviewArticles).toHaveBeenCalledWith(
        "2026-11-12",
        [
          {
            chat_id: "chat-1",
            message_id: "message-1",
            asked_at: "2026-11-12T10:00:00+07:00",
            question: "Quang hợp diễn ra như thế nào?",
          },
        ],
      );
    });

    await user.click(searchItem);
    expect(screen.queryByText("Bài đọc bách khoa")).toBeNull();
    await user.click(searchItem);
    expect(await screen.findByText("Bài đọc bách khoa")).toBeTruthy();
    expect(mocks.syncReviewArticles).toHaveBeenCalledTimes(1);
  });

  it("shows saved detailed documents and opens the selected content on explain", async () => {
    const user = userEvent.setup();
    mocks.planStudyPacks.mockResolvedValue([
      {
        id: "pack-1",
        plan_id: "plan-1",
        task_indices: [0],
        plan_subject: "Toán",
        plan_grade: 11,
        plan_goal: "Ôn đạo hàm",
        title: "Tài liệu ôn đạo hàm",
        material: "Quy tắc và ví dụ về đạo hàm.",
        created_at: 1,
        quiz: {
          id: "quiz-1",
          subject: "Toán",
          topic: "Quy tắc đạo hàm",
          grade: 11,
          difficulty: "medium",
          questions: [
            {
              prompt: "Đạo hàm của x² là gì?",
              options: ["x", "2x", "2", "x²"],
            },
          ],
        },
      },
      {
        id: "pack-2",
        plan_id: "plan-2",
        task_indices: [0, 1],
        plan_subject: "Vật lý",
        plan_grade: 10,
        plan_goal: "Ôn mạch điện",
        title: "Tài liệu ôn mạch điện",
        material: "Định luật Ôm và các dạng mạch điện.",
        created_at: 2,
        quiz: {
          id: "quiz-2",
          subject: "Vật lý",
          topic: "Định luật Ôm",
          grade: 10,
          difficulty: "medium",
          questions: [
            {
              prompt: "Công thức định luật Ôm là gì?",
              options: ["U = IR", "P = UI", "I = UR", "R = UI"],
            },
          ],
        },
      },
    ]);

    render(
      <MemoryRouter initialEntries={["/learning/explain"]}>
        <Routes>
          <Route path="/learning/:tab" element={<LearningTutorPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole("heading", { name: "Lịch sử tài liệu chi tiết" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Hỏi gia sư" })).toBeNull();
    expect(screen.queryByRole("heading", { name: "Lời giải" })).toBeNull();
    expect(await screen.findByText("Quy tắc và ví dụ về đạo hàm.")).toBeTruthy();

    await user.click(
      screen.getByRole("button", { name: /Tài liệu ôn mạch điện/ }),
    );
    expect(
      await screen.findByText("Định luật Ôm và các dạng mạch điện."),
    ).toBeTruthy();
  });

  it("generates a study pack from selected plan tasks and opens it in explain", async () => {
    const user = userEvent.setup();
    mocks.plans.mockResolvedValue([
      {
        id: "plan-1",
        subject: "Toán",
        grade: 11,
        goal: "Ôn đạo hàm",
        created_at: 0,
        tasks: [
          {
            date: "2026-11-13",
            title: "Quy tắc đạo hàm",
            focus: "Nắm quy tắc",
            activity: "Giải bài mẫu",
            minutes: 30,
            completed: false,
            completed_at: null,
          },
        ],
      },
    ]);
    const studyPack = {
      id: "pack-1",
      plan_id: "plan-1",
      task_indices: [0],
      plan_subject: "Toán",
      plan_grade: 11,
      plan_goal: "Ôn đạo hàm",
      title: "Tài liệu ôn đạo hàm",
      material: "Quy tắc và ví dụ về đạo hàm.",
      created_at: 1,
      quiz: {
        id: "quiz-1",
        subject: "Toán",
        topic: "Quy tắc đạo hàm",
        grade: 11,
        difficulty: "medium",
        questions: [
          {
            prompt: "Đạo hàm của x² là gì?",
            options: ["x", "2x", "2", "x²"],
          },
        ],
      },
    };
    mocks.createPlanStudyPack.mockResolvedValue(studyPack);
    mocks.planStudyPacks.mockResolvedValue([studyPack]);

    render(
      <MemoryRouter initialEntries={["/learning/plan"]}>
        <Routes>
          <Route path="/learning/:tab" element={<LearningTutorPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(
      await screen.findByRole("checkbox", {
        name: "Chọn Quy tắc đạo hàm để lập tài liệu",
      }),
    );
    await user.click(screen.getByRole("button", { name: "Lập tài liệu chi tiết" }));

    expect(await screen.findByText("Quy tắc và ví dụ về đạo hàm.")).toBeTruthy();
    expect(mocks.createPlanStudyPack).toHaveBeenCalledWith({
      plan_id: "plan-1",
      task_indices: [0],
    });
    expect(screen.getByText("Bộ câu hỏi luyện tập")).toBeTruthy();
  });
});
