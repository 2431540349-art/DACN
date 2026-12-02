import { useCallback, useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Award,
  BookOpen,
  CalendarCheck,
  ChartNoAxesCombined,
  CheckCircle2,
  ClipboardList,
  GraduationCap,
  Lightbulb,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import {
  type PlanStudyPack,
  type ChatReviewArticle,
  learningTutorApi,
  type LearningHistoryItem,
  type StudyPlan,
  type StudyProgress,
  type StudentAccount,
  type TutorMaterial,
  type TutorQuiz,
  type ChatReviewQuestion,
} from "../../api/modules/learningTutor";
import {
  chatQuestionDay,
  collectChatHistoryQuestions,
} from "./chatReviewHistory";
import styles from "./index.module.less";

type Tab = "ask" | "explain" | "materials" | "practice" | "plan" | "progress";

const tabs: {
  id: Tab;
  label: string;
  icon: LucideIcon;
}[] = [
  { id: "ask", label: "Ôn tập", icon: BookOpen },
  { id: "explain", label: "Giải bài", icon: Lightbulb },
  { id: "materials", label: "Tài liệu", icon: BookOpen },
  { id: "practice", label: "Luyện tập", icon: ClipboardList },
  { id: "plan", label: "Kế hoạch", icon: CalendarCheck },
  { id: "progress", label: "Tiến độ", icon: ChartNoAxesCombined },
];

const localDate = () => {
  const today = new Date();
  return [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, "0"),
    String(today.getDate()).padStart(2, "0"),
  ].join("-");
};

function LearningTutorPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const tab = useMemo<Tab>(() => {
    const pathTab = location.pathname.split("/").pop();
    return tabs.some((item) => item.id === pathTab)
      ? (pathTab as Tab)
      : "ask";
  }, [location.pathname]);
  const navigationState = location.state as { studyPackId?: string } | null;
  const routeStudyPackId = navigationState?.studyPackId;
  const [student, setStudent] = useState<StudentAccount | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [retryKey, setRetryKey] = useState(0);
  const [materials, setMaterials] = useState<TutorMaterial[]>([]);
  const [history, setHistory] = useState<LearningHistoryItem[]>([]);
  const [plans, setPlans] = useState<StudyPlan[]>([]);
  const [studyPacks, setStudyPacks] = useState<PlanStudyPack[]>([]);
  const [studyPacksLoading, setStudyPacksLoading] = useState(false);
  const [studyPacksError, setStudyPacksError] = useState("");
  const [selectedStudyPackId, setSelectedStudyPackId] = useState<string | null>(
    routeStudyPackId ?? null,
  );
  const [progress, setProgress] = useState<StudyProgress[]>([]);
  const [reviewQuestions, setReviewQuestions] = useState<ChatReviewQuestion[]>(
    [],
  );
  const [reviewArticles, setReviewArticles] = useState<ChatReviewArticle[]>([]);
  const [selectedReviewKey, setSelectedReviewKey] = useState<string | null>(
    null,
  );
  const [reviewLoading, setReviewLoading] = useState(false);
  const [reviewError, setReviewError] = useState("");
  const [reviewRetryKey, setReviewRetryKey] = useState(0);
  const [generatingReviewKey, setGeneratingReviewKey] = useState<string | null>(
    null,
  );
  const [recommendations, setRecommendations] = useState<
    { subject: string; topic: string; accuracy: number; reason: string }[]
  >([]);
  const [quiz, setQuiz] = useState<TutorQuiz | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<number[]>([]);
  const [quizResult, setQuizResult] = useState<{
    score: number;
    total: number;
    feedback: {
      question_index: number;
      correct: boolean;
      correct_index: number;
      explanation: string;
    }[];
  } | null>(null);
  const selectedStudyPack =
    studyPacks.find((pack) => pack.id === selectedStudyPackId) ??
    studyPacks[0] ??
    null;

  const refreshDashboard = useCallback(async () => {
    const [nextMaterials, nextHistory, nextPlans, nextProgress] =
      await Promise.all([
        learningTutorApi.materials(),
        learningTutorApi.history(),
        learningTutorApi.plans(),
        learningTutorApi.progress(),
      ]);
    setMaterials(nextMaterials);
    setHistory(nextHistory);
    setPlans(nextPlans);
    setProgress(nextProgress.topics);
    setRecommendations(nextProgress.recommendations);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([learningTutorApi.me(), refreshDashboard()])
      .then(([current]) => {
        if (!cancelled) {
          setStudent(current);
          setError("");
        }
      })
      .catch((reason: unknown) => {
        if (cancelled) return;
        setStudent(null);
        setError(reason instanceof Error ? reason.message : "Không tải được dữ liệu.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [refreshDashboard, retryKey]);

  useEffect(() => {
    if (routeStudyPackId) setSelectedStudyPackId(routeStudyPackId);
  }, [routeStudyPackId]);

  useEffect(() => {
    if (tab !== "explain" || !student) return;
    let cancelled = false;
    setStudyPacksLoading(true);
    setStudyPacksError("");
    learningTutorApi
      .planStudyPacks()
      .then((items) => {
        if (!cancelled) setStudyPacks(items);
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setStudyPacksError(
            reason instanceof Error
              ? reason.message
              : "Không thể tải lịch sử tài liệu chi tiết.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setStudyPacksLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [retryKey, student, tab]);

  useEffect(() => {
    if (tab !== "ask" || !student) return;
    let cancelled = false;
    setReviewLoading(true);
    setReviewError("");
    collectChatHistoryQuestions()
      .then((questions) => {
        if (!cancelled) setReviewQuestions(questions);
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setReviewError(
            reason instanceof Error
              ? reason.message
              : "Không thể tải lịch sử tìm kiếm.",
          );
        }
      })
      .finally(() => {
        if (!cancelled) setReviewLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reviewRetryKey, student, tab]);

  const createReviewArticle = async (question: ChatReviewQuestion) => {
    const key = `${question.chat_id}:${question.message_id}`;
    setSelectedReviewKey(key);
    setReviewError("");
    const existing = reviewArticles.find(
      (article) =>
        article.chat_id === question.chat_id &&
        article.message_id === question.message_id,
    );
    if (existing) return;

    const day = chatQuestionDay(question.asked_at);
    if (!day) {
      setReviewError("Không xác định được ngày của nội dung tìm kiếm này.");
      return;
    }

    setGeneratingReviewKey(key);
    try {
      const { articles } = await learningTutorApi.syncReviewArticles(day, [
        question,
      ]);
      const article = articles.find(
        (item) =>
          item.chat_id === question.chat_id &&
          item.message_id === question.message_id,
      );
      if (!article) {
        throw new Error("Không tìm thấy nội dung ôn tập vừa tạo.");
      }
      setReviewArticles((current) => [
        ...current.filter(
          (item) =>
            item.chat_id !== article.chat_id ||
            item.message_id !== article.message_id,
        ),
        article,
      ]);
    } catch (reason) {
      setReviewError(
        reason instanceof Error
          ? reason.message
          : "Không thể tạo nội dung ôn tập.",
      );
    } finally {
      setGeneratingReviewKey(null);
    }
  };

  const toggleReviewQuestion = (question: ChatReviewQuestion) => {
    if (generatingReviewKey) return;
    const key = `${question.chat_id}:${question.message_id}`;
    if (selectedReviewKey === key) {
      setSelectedReviewKey(null);
      setReviewError("");
      return;
    }
    void createReviewArticle(question);
  };

  const runAction = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await action();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Đã xảy ra lỗi.");
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <main className={styles.page}>
        <div className={styles.center}>
          <RefreshCw size={26} className={styles.spinIcon} />
          <span>Đang tải...</span>
        </div>
      </main>
    );
  }

  if (!student) {
    return (
      <main className={styles.page}>
        <section className={styles.card} role="alert">
          <h1>Không tải được không gian học tập</h1>
          <p className={styles.error}>{error || "Hãy đăng nhập lại vào QwenPaw."}</p>
          <button
            className={styles.primaryButton}
            onClick={() => setRetryKey((current) => current + 1)}
            type="button"
          >
            <RefreshCw size={14} />
            <span>Thử lại</span>
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <div>
          <p className={styles.eyebrow}>
            <Sparkles size={13} />
            <span>KHÔNG GIAN HỌC TẬP CÁ NHÂN</span>
          </p>
          <p className={styles.muted}>Ôn tập nội dung từ lịch sử tìm kiếm của bạn.</p>
        </div>
        <div className={styles.account}>
          <UserRound size={15} />
          <span>Xin chào, <strong>{student.username}</strong></span>
        </div>
      </header>

      <nav className={styles.navigation} aria-label="Chức năng học tập">
        {tabs.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={tab === item.id ? styles.activeTab : ""}
              onClick={() => {
                navigate(`/learning/${item.id}`);
                setError("");
                setNotice("");
              }}
              type="button"
            >
              <Icon size={16} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {error && (
        <div className={styles.errorBanner} role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}
      {notice && (
        <div className={styles.noticeBanner} role="status">
          <CheckCircle2 size={16} />
          <span>{notice}</span>
        </div>
      )}

      {tab === "ask" && (
        <ReviewArticlesPanel
          questions={reviewQuestions}
          articles={reviewArticles}
          selectedKey={selectedReviewKey}
          loading={reviewLoading}
          generatingKey={generatingReviewKey}
          error={reviewError}
          onToggle={toggleReviewQuestion}
          onRetryArticle={createReviewArticle}
          onRetry={() => setReviewRetryKey((current) => current + 1)}
        />
      )}
      {tab === "explain" && (
        <>
          <PlanStudyPackHistoryPanel
            packs={studyPacks}
            loading={studyPacksLoading}
            error={studyPacksError}
            selectedPackId={selectedStudyPack?.id ?? null}
            onSelect={setSelectedStudyPackId}
          />
          {selectedStudyPack && (
              <PlanStudyPackPanel
                key={selectedStudyPack.quiz.id}
                pack={selectedStudyPack}
                busy={busy}
                onSubmit={async (answers) => {
                  setBusy(true);
                  setError("");
                  setNotice("");
                  try {
                    const result = await learningTutorApi.submitQuiz(
                      selectedStudyPack.quiz.id,
                      answers,
                    );
                    await refreshDashboard();
                    setNotice("Đã chấm bộ câu hỏi và cập nhật tiến độ học tập.");
                    return result;
                  } catch (reason) {
                    setError(
                      reason instanceof Error
                        ? reason.message
                        : "Không thể chấm bài.",
                    );
                    return null;
                  } finally {
                    setBusy(false);
                  }
                }}
              />
          )}
        </>
      )}
      {tab === "materials" && (
        <MaterialsPanel
          materials={materials}
          busy={busy}
          onAdd={(input) => runAction(async () => {
            await learningTutorApi.addMaterial(input);
            await refreshDashboard();
            setNotice("Đã lưu tài liệu. Gia sư sẽ tìm nội dung liên quan khi bạn hỏi.");
          })}
          onDelete={(id) => runAction(async () => {
            await learningTutorApi.deleteMaterial(id);
            await refreshDashboard();
          })}
        />
      )}
      {tab === "practice" && (
        <PracticePanel
          busy={busy}
          quiz={quiz}
          answers={quizAnswers}
          result={quizResult}
          onGenerate={(input) => runAction(async () => {
            const result = await learningTutorApi.createQuiz(input);
            setQuiz(result);
            setQuizAnswers(result.questions.map(() => -1));
            setQuizResult(null);
          })}
          onAnswer={(question, answerIndex) => {
            setQuizAnswers((current) => current.map((value, index) => index === question ? answerIndex : value));
            setQuizResult(null);
          }}
          onSubmit={() => runAction(async () => {
            if (!quiz) return;
            const result = await learningTutorApi.submitQuiz(quiz.id, quizAnswers);
            setQuizResult(result);
            await refreshDashboard();
            setNotice("Đã lưu kết quả vào tiến độ học tập của bạn.");
          })}
        />
      )}
      {tab === "plan" && (
        <PlanPanel
          busy={busy}
          plans={plans}
          onCreateStudyPack={(planId, taskIndices) => runAction(async () => {
            const studyPack = await learningTutorApi.createPlanStudyPack({
              plan_id: planId,
              task_indices: taskIndices,
            });
            navigate("/learning/explain", {
              state: { studyPackId: studyPack.id },
            });
          })}
          onCreate={(input) => runAction(async () => {
            await learningTutorApi.createPlan(input);
            await refreshDashboard();
            setNotice("Đã tạo kế hoạch học cá nhân.");
          })}
          onToggleTask={(planId, taskIndex, completed) => runAction(async () => {
            await learningTutorApi.completeTask(planId, taskIndex, completed);
            await refreshDashboard();
          })}
        />
      )}
      {tab === "progress" && (
        <ProgressPanel
          progress={progress}
          recommendations={recommendations}
          history={history}
        />
      )}
    </main>
  );
}

function AcademicFields() {
  return (
    <>
      <label>
        Môn học
        <input name="subject" required maxLength={80} placeholder="Ví dụ: Toán" />
      </label>
      <label>
        Khối lớp
        <select name="grade" defaultValue="10">
          <option value="10">Lớp 10</option>
          <option value="11">Lớp 11</option>
          <option value="12">Lớp 12</option>
        </select>
      </label>
    </>
  );
}

function PlanStudyPackPanel({
  pack,
  busy,
  onSubmit,
}: {
  pack: PlanStudyPack;
  busy: boolean;
  onSubmit: (answers: number[]) => Promise<{
    score: number;
    total: number;
    feedback: {
      question_index: number;
      correct: boolean;
      correct_index: number;
      explanation: string;
    }[];
  } | null>;
}) {
  const [answers, setAnswers] = useState(
    () => pack.quiz.questions.map(() => -1),
  );
  const [result, setResult] = useState<{
    score: number;
    total: number;
    feedback: {
      question_index: number;
      correct: boolean;
      correct_index: number;
      explanation: string;
    }[];
  } | null>(null);

  return (
    <section className={`${styles.card} ${styles.planStudyPack}`}>
      <SectionHeading
        title={pack.title}
        description={`${pack.quiz.subject} · Lớp ${pack.quiz.grade} · ${pack.quiz.topic}`}
      />
      <div className={styles.studyMaterial}>{pack.material}</div>
      <h3 className={styles.studyQuestionsHeading}>Bộ câu hỏi luyện tập</h3>
      <div className={styles.quizList}>
        {pack.quiz.questions.map((question, questionIndex) => (
          <fieldset
            className={styles.questionCard}
            key={`${pack.quiz.id}-${questionIndex}`}
          >
            <legend>{questionIndex + 1}. {question.prompt}</legend>
            {question.options.map((option, optionIndex) => (
              <label className={styles.option} key={optionIndex}>
                <input
                  type="radio"
                  name={`plan-question-${questionIndex}`}
                  checked={answers[questionIndex] === optionIndex}
                  disabled={Boolean(result)}
                  onChange={() =>
                    setAnswers((current) =>
                      current.map((value, index) =>
                        index === questionIndex ? optionIndex : value,
                      ),
                    )
                  }
                />
                {option}
              </label>
            ))}
            {result && (
              <p
                className={
                  result.feedback[questionIndex]?.correct
                    ? styles.correct
                    : styles.incorrect
                }
              >
                {result.feedback[questionIndex]?.correct
                  ? "Chính xác."
                  : `Chưa đúng. Đáp án: ${question.options[result.feedback[questionIndex]?.correct_index]}.`}{" "}
                {result.feedback[questionIndex]?.explanation}
              </p>
            )}
          </fieldset>
        ))}
        {!result && (
          <button
            className={styles.primaryButton}
            disabled={busy || answers.some((answer) => answer < 0)}
            onClick={() => {
              void onSubmit(answers).then((submitted) => {
                if (submitted) setResult(submitted);
              });
            }}
            type="button"
          >
            {busy ? "Đang chấm bài…" : "Nộp bài"}
          </button>
        )}
        {result && (
          <div className={styles.score}>
            <Award size={18} />
            <span>Kết quả: {result.score}/{result.total} câu đúng</span>
          </div>
        )}
      </div>
    </section>
  );
}

function ReviewArticlesPanel({
  questions,
  articles,
  selectedKey,
  error,
  loading,
  generatingKey,
  onToggle,
  onRetryArticle,
  onRetry,
}: {
  questions: ChatReviewQuestion[];
  articles: ChatReviewArticle[];
  selectedKey: string | null;
  error: string;
  loading: boolean;
  generatingKey: string | null;
  onToggle: (question: ChatReviewQuestion) => void;
  onRetryArticle: (question: ChatReviewQuestion) => void;
  onRetry: () => void;
}) {
  return (
    <section className={`${styles.card} ${styles.reviewArticles}`}>
      <SectionHeading
        title="Lịch sử tìm kiếm"
        description="Chọn một nội dung để tự động phát triển thành bài ôn tập."
      />
      {loading ? (
        <div className={styles.empty}>
          <RefreshCw size={18} className={styles.spinIcon} />
          <span>Đang tải lịch sử tìm kiếm…</span>
        </div>
      ) : error && questions.length === 0 ? (
        <div className={styles.reviewError} role="alert">
          <p>{error}</p>
          <button
            className={styles.secondaryButton}
            onClick={onRetry}
            type="button"
          >
            Thử tải lại
          </button>
        </div>
      ) : questions.length > 0 ? (
        <div className={styles.reviewArticleList}>
          {questions.map((question) => {
            const key = `${question.chat_id}:${question.message_id}`;
            const expanded = selectedKey === key;
            const article = articles.find(
              (item) =>
                item.chat_id === question.chat_id &&
                item.message_id === question.message_id,
            );
            const generating = generatingKey === key;
            return (
              <article className={styles.reviewArticle} key={key}>
                <button
                  aria-expanded={expanded}
                  className={styles.reviewQuestion}
                  onClick={() => onToggle(question)}
                  type="button"
                >
                  <span>{question.question}</span>
                  <time>
                    {new Date(question.asked_at).toLocaleString([], {
                      dateStyle: "short",
                      timeStyle: "short",
                    })}
                  </time>
                </button>
                {expanded && (
                  <div className={styles.reviewArticleContent}>
                    {generating ? (
                      <div className={styles.empty}>
                        <RefreshCw size={18} className={styles.spinIcon} />
                        <span>Đang phát triển nội dung ôn tập…</span>
                      </div>
                    ) : article ? (
                      <div className={styles.answer}>{article.article}</div>
                    ) : error ? (
                      <div className={styles.reviewError} role="alert">
                        <p>{error}</p>
                        <button
                          className={styles.secondaryButton}
                          onClick={() => onRetryArticle(question)}
                          type="button"
                        >
                          Thử lại
                        </button>
                      </div>
                    ) : null}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      ) : (
        <EmptyState text="Chưa có nội dung tìm kiếm nào trong lịch sử trò chuyện." />
      )}
    </section>
  );
}

function MaterialsPanel({
  materials,
  busy,
  onAdd,
  onDelete,
}: {
  materials: TutorMaterial[];
  busy: boolean;
  onAdd: (input: { subject: string; grade: number; title: string; content: string }) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void onAdd({
      subject: String(form.get("subject") || ""),
      grade: Number(form.get("grade") || 10),
      title: String(form.get("title") || ""),
      content: String(form.get("content") || ""),
    });
  };
  return (
    <div className={styles.columns}>
      <section className={styles.card}>
        <SectionHeading title="Thêm tài liệu học" description="Dán ghi chú hoặc nội dung bài học để gia sư tìm kiếm làm ngữ cảnh trả lời (RAG)." />
        <form className={styles.form} onSubmit={submit}>
          <div className={styles.formGrid}><AcademicFields /></div>
          <label>Tiêu đề tài liệu<input name="title" required maxLength={150} placeholder="Tên chương, bài học…" /></label>
          <label>Nội dung<textarea name="content" required maxLength={50000} rows={10} placeholder="Dán nội dung tài liệu vào đây…" /></label>
          <button className={styles.primaryButton} disabled={busy} type="submit">
            {busy ? (
              <>
                <RefreshCw size={14} className={styles.spinIcon} />
                <span>Đang lưu…</span>
              </>
            ) : (
              <>
                <Plus size={14} />
                <span>Lưu tài liệu</span>
              </>
            )}
          </button>
        </form>
      </section>
      <section className={styles.card}>
        <SectionHeading title="Tài liệu của tôi" description={`${materials.length} tài liệu đã lưu`} />
        {materials.length ? materials.map((material) => (
          <article className={styles.listItem} key={material.id}>
            <div><strong>{material.title}</strong><p>{material.subject} · Lớp {material.grade}</p></div>
            <button
              className={styles.textButton}
              disabled={busy}
              onClick={() => void onDelete(material.id)}
              type="button"
            >
              <Trash2 size={13} />
              <span>Xóa</span>
            </button>
          </article>
        )) : <EmptyState text="Chưa có tài liệu. Thêm học liệu để câu trả lời có căn cứ." />}
      </section>
    </div>
  );
}

function PracticePanel({
  busy,
  quiz,
  answers,
  result,
  onGenerate,
  onAnswer,
  onSubmit,
}: {
  busy: boolean;
  quiz: TutorQuiz | null;
  answers: number[];
  result: { score: number; total: number; feedback: { question_index: number; correct: boolean; correct_index: number; explanation: string }[] } | null;
  onGenerate: (input: { subject: string; topic: string; grade: number; difficulty: "easy" | "medium" | "hard"; count: number }) => Promise<void>;
  onAnswer: (question: number, answer: number) => void;
  onSubmit: () => Promise<void>;
}) {
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void onGenerate({
      subject: String(form.get("subject") || ""),
      topic: String(form.get("topic") || ""),
      grade: Number(form.get("grade") || 10),
      difficulty: String(form.get("difficulty") || "medium") as "easy" | "medium" | "hard",
      count: Number(form.get("count") || 5),
    });
  };
  return (
    <div className={styles.columns}>
      <section className={styles.card}>
        <SectionHeading title="Tạo bài luyện tập" description="Gia sư tạo câu hỏi trắc nghiệm và dùng tài liệu môn học nếu có." />
        <form className={styles.form} onSubmit={submit}>
          <div className={styles.formGrid}><AcademicFields /></div>
          <label>Chủ đề<input name="topic" required maxLength={120} placeholder="Ví dụ: Đạo hàm" /></label>
          <div className={styles.formGrid}>
            <label>Độ khó<select name="difficulty" defaultValue="medium"><option value="easy">Cơ bản</option><option value="medium">Trung bình</option><option value="hard">Nâng cao</option></select></label>
            <label>Số câu<select name="count" defaultValue="5"><option value="3">3 câu</option><option value="5">5 câu</option><option value="10">10 câu</option></select></label>
          </div>
          <button className={styles.primaryButton} disabled={busy} type="submit">
            {busy ? (
              <>
                <RefreshCw size={14} className={styles.spinIcon} />
                <span>Đang tạo đề…</span>
              </>
            ) : (
              <>
                <Plus size={14} />
                <span>Tạo bài luyện tập</span>
              </>
            )}
          </button>
        </form>
      </section>
      <section className={styles.card}>
        <SectionHeading title="Bài làm" description={quiz ? `${quiz.subject} · ${quiz.topic}` : "Tạo một bài luyện tập để bắt đầu."} />
        {quiz ? (
          <div className={styles.quizList}>
            {quiz.questions.map((question, questionIndex) => (
              <fieldset className={styles.questionCard} key={`${quiz.id}-${questionIndex}`}>
                <legend>{questionIndex + 1}. {question.prompt}</legend>
                {question.options.map((option, optionIndex) => (
                  <label className={styles.option} key={optionIndex}>
                    <input type="radio" name={`question-${questionIndex}`} checked={answers[questionIndex] === optionIndex} disabled={Boolean(result)} onChange={() => onAnswer(questionIndex, optionIndex)} />
                    {option}
                  </label>
                ))}
                {result && (
                  <p className={result.feedback[questionIndex]?.correct ? styles.correct : styles.incorrect}>
                    {result.feedback[questionIndex]?.correct ? "Chính xác." : `Chưa đúng. Đáp án: ${question.options[result.feedback[questionIndex]?.correct_index]}.`} {result.feedback[questionIndex]?.explanation}
                  </p>
                )}
              </fieldset>
            ))}
            {!result && (
              <button
                className={styles.primaryButton}
                disabled={busy || answers.some((value) => value < 0)}
                onClick={() => void onSubmit()}
                type="button"
              >
                {busy ? (
                  <>
                    <RefreshCw size={14} className={styles.spinIcon} />
                    <span>Đang nộp…</span>
                  </>
                ) : (
                  <>
                    <Send size={14} />
                    <span>Nộp bài</span>
                  </>
                )}
              </button>
            )}
            {result && (
              <div className={styles.score}>
                <Award size={18} />
                <span>Kết quả: {result.score}/{result.total} câu đúng</span>
              </div>
            )}
          </div>
        ) : <EmptyState text="Bài luyện tập sẽ hiển thị tại đây." />}
      </section>
    </div>
  );
}

function PlanPanel({
  busy,
  plans,
  onCreateStudyPack,
  onCreate,
  onToggleTask,
}: {
  busy: boolean;
  plans: StudyPlan[];
  onCreateStudyPack: (planId: string, taskIndices: number[]) => Promise<void>;
  onCreate: (input: { subject: string; grade: number; goal: string; start_date: string; days: number; daily_minutes: number; weekdays: number[] }) => Promise<void>;
  onToggleTask: (planId: string, taskIndex: number, completed: boolean) => Promise<void>;
}) {
  const [weekdays, setWeekdays] = useState([0, 1, 2, 3, 4]);
  const [selectedTasks, setSelectedTasks] = useState<Record<string, number[]>>({});
  const weekdayNames = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    void onCreate({
      subject: String(form.get("subject") || ""),
      grade: Number(form.get("grade") || 10),
      goal: String(form.get("goal") || ""),
      start_date: String(form.get("start_date") || localDate()),
      days: Number(form.get("days") || 7),
      daily_minutes: Number(form.get("daily_minutes") || 30),
      weekdays,
    });
  };
  return (
    <div className={styles.columns}>
      <section className={styles.card}>
        <SectionHeading title="Lập kế hoạch học cá nhân" description="Gia sư chia mục tiêu thành các buổi học dựa trên lịch và thời lượng bạn chọn." />
        <form className={styles.form} onSubmit={submit}>
          <div className={styles.formGrid}><AcademicFields /></div>
          <label>Mục tiêu học tập<input name="goal" required maxLength={500} placeholder="Ví dụ: Nắm vững chương hàm số bậc hai" /></label>
          <div className={styles.formGrid}>
            <label>Bắt đầu từ<input name="start_date" type="date" defaultValue={localDate()} required /></label>
            <label>Khoảng ngày<input name="days" type="number" min={1} max={30} defaultValue={7} required /></label>
          </div>
          <label>Thời lượng mỗi buổi (phút)<input name="daily_minutes" type="number" min={10} max={180} defaultValue={30} required /></label>
          <div className={styles.weekdays}>
            <span>Ngày có thể học</span>
            <div className={styles.weekdayList}>
              {weekdayNames.map((name, day) => (
                <label key={day}>
                  <input
                    type="checkbox"
                    checked={weekdays.includes(day)}
                    onChange={() =>
                      setWeekdays((current) =>
                        current.includes(day)
                          ? current.filter((value) => value !== day)
                          : [...current, day].sort(),
                      )
                    }
                  />
                  <span>{name}</span>
                </label>
              ))}
            </div>
          </div>
          <button className={styles.primaryButton} disabled={busy || weekdays.length === 0} type="submit">
            {busy ? (
              <>
                <RefreshCw size={14} className={styles.spinIcon} />
                <span>Đang lập kế hoạch…</span>
              </>
            ) : (
              <>
                <Plus size={14} />
                <span>Tạo kế hoạch</span>
              </>
            )}
          </button>
        </form>
      </section>
      <section className={styles.card}>
        <SectionHeading title="Kế hoạch của tôi" description="Đánh dấu hoàn thành để cập nhật tiến độ." />
        {plans.length ? plans.map((plan) => (
          <article className={styles.plan} key={plan.id}>
            <div className={styles.planTitle}><div><strong>{plan.subject} · Lớp {plan.grade}</strong><p>{plan.goal}</p></div><span>{plan.tasks.filter((task) => task.completed).length}/{plan.tasks.length} buổi</span></div>
            {plan.tasks.map((task, index) => (
              <div className={styles.planTask} key={`${plan.id}-${task.date}-${index}`}>
                <label className={styles.taskSelect}>
                  <input
                    type="checkbox"
                    checked={selectedTasks[plan.id]?.includes(index) ?? false}
                    disabled={busy}
                    onChange={(event) =>
                      setSelectedTasks((current) => {
                        const selected = current[plan.id] ?? [];
                        const next = event.target.checked
                          ? [...selected, index].sort((a, b) => a - b)
                          : selected.filter((item) => item !== index);
                        return { ...current, [plan.id]: next };
                      })
                    }
                    aria-label={`Chọn ${task.title} để lập tài liệu`}
                  />
                  <div><strong>{task.date} · {task.title}</strong><p>{task.focus} — {task.activity}</p><small>{task.minutes} phút</small></div>
                </label>
                <label className={styles.taskComplete}>
                  <input type="checkbox" checked={task.completed} disabled={busy} onChange={(event) => void onToggleTask(plan.id, index, event.target.checked)} />
                  <span>Hoàn thành</span>
                </label>
              </div>
            ))}
            <button
              className={styles.primaryButton}
              disabled={busy || !(selectedTasks[plan.id]?.length)}
              onClick={() =>
                void onCreateStudyPack(plan.id, selectedTasks[plan.id] ?? [])
              }
              type="button"
            >
              {busy ? "Đang lập tài liệu..." : "Lập tài liệu chi tiết"}
            </button>
          </article>
        )) : <EmptyState text="Chưa có kế hoạch học. Hãy nhập mục tiêu để tạo kế hoạch đầu tiên." />}
      </section>
    </div>
  );
}

function PlanStudyPackHistoryPanel({
  packs,
  loading,
  error,
  selectedPackId,
  onSelect,
}: {
  packs: PlanStudyPack[];
  loading: boolean;
  error: string;
  selectedPackId: string | null;
  onSelect: (packId: string) => void;
}) {
  return (
    <section className={`${styles.card} ${styles.studyPackHistory}`}>
      <SectionHeading
        title="Lịch sử tài liệu chi tiết"
        description="Chọn một tài liệu đã lập để mở lại phần bài học và câu hỏi."
      />
      {error ? (
        <div className={styles.reviewError} role="alert">
          <p>{error}</p>
        </div>
      ) : loading ? (
        <div className={styles.empty}>
          <RefreshCw size={18} className={styles.spinIcon} />
          <span>Đang tải lịch sử tài liệu…</span>
        </div>
      ) : packs.length > 0 ? (
        <div className={styles.studyPackHistoryList}>
          {packs.map((pack) => (
            <button
              aria-pressed={selectedPackId === pack.id}
              className={`${styles.studyPackHistoryItem} ${
                selectedPackId === pack.id
                  ? styles.studyPackHistoryItemActive
                  : ""
              }`}
              key={pack.id}
              onClick={() => onSelect(pack.id)}
              type="button"
            >
              <span>
                <strong>{pack.title}</strong>
                <small>
                  {pack.quiz.subject} · Lớp {pack.quiz.grade} · {pack.quiz.topic}
                </small>
              </span>
              <time>{new Date(pack.created_at * 1000).toLocaleString()}</time>
            </button>
          ))}
        </div>
      ) : (
        <EmptyState text="Chưa có tài liệu chi tiết. Hãy lập tài liệu từ một kế hoạch để lưu nội dung tại đây." />
      )}
    </section>
  );
}

function ProgressPanel({
  progress,
  recommendations,
  history,
}: {
  progress: StudyProgress[];
  recommendations: { subject: string; topic: string; accuracy: number; reason: string }[];
  history: LearningHistoryItem[];
}) {
  const totalAnswered = useMemo(() => progress.reduce((sum, item) => sum + item.total, 0), [progress]);
  return (
    <div className={styles.progressGrid}>
      <section className={styles.card}>
        <SectionHeading title="Tiến độ theo chủ đề" description={`${progress.length} chủ đề đã luyện · ${totalAnswered} câu đã làm`} />
        {progress.length ? progress.map((item) => (
          <article className={styles.progressItem} key={`${item.subject}-${item.topic}`}>
            <div><strong>{item.subject} · {item.topic}</strong><span>{Math.round(item.accuracy * 100)}%</span></div>
            <div className={styles.progressTrack}><span style={{ width: `${Math.round(item.accuracy * 100)}%` }} /></div>
            <small>{item.correct}/{item.total} câu đúng · {item.attempts} lượt làm</small>
          </article>
        )) : <EmptyState text="Hãy hoàn thành bài luyện tập để xem tiến độ theo chủ đề." />}
      </section>
      <section className={styles.card}>
        <SectionHeading title="Gợi ý ôn tập" description="Ưu tiên những chủ đề có kết quả luyện tập thấp." />
        {recommendations.length ? recommendations.map((item) => (
          <article className={styles.recommendation} key={`${item.subject}-${item.topic}`}>
            <strong>{item.subject} · {item.topic}</strong>
            <p>{item.reason}</p>
            <span>Độ chính xác hiện tại: {Math.round(item.accuracy * 100)}%</span>
          </article>
        )) : <EmptyState text="Chưa có chủ đề cần ưu tiên. Hãy làm bài luyện tập để nhận gợi ý." />}
      </section>
      <section className={`${styles.card} ${styles.historyCard}`}>
        <SectionHeading title="Lịch sử hỏi đáp" description="Các câu hỏi gần đây đã lưu trong tài khoản này." />
        {history.length ? history.slice(0, 10).map((item) => (
          <article className={styles.historyItem} key={item.id}>
            <div><strong>{item.subject} · {item.topic}</strong><time>{new Date(item.created_at * 1000).toLocaleString()}</time></div>
            <p>{item.prompt}</p>
            <details><summary>Xem câu trả lời</summary><p>{item.response}</p></details>
          </article>
        )) : <EmptyState text="Lịch sử câu hỏi sẽ hiển thị tại đây." />}
      </section>
    </div>
  );
}

function SectionHeading({ title, description }: { title: string; description: string }) {
  return <div className={styles.sectionHeading}><h2>{title}</h2><p>{description}</p></div>;
}

function EmptyState({ text }: { text: string }) {
  return (
    <div className={styles.empty}>
      <GraduationCap size={28} className={styles.emptyIcon} />
      <span>{text}</span>
    </div>
  );
}

export default LearningTutorPage;
