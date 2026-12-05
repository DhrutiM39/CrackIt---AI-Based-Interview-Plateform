import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import vercelConfigRaw from "../../vercel.json?raw";

const {
  mockAuthState,
  mockLogin,
  mockSignup,
  mockLogout,
  mockUpdateUser,
  mockRefreshUser,
  mockAdminApi,
  mockDashboardApi,
  mockSubjectsApi,
  mockDomainsApi,
  mockLinkedinApi,
  mockResumeApi,
  mockProjectsApi,
  mockProfileApi,
  mockSettingsApi,
  mockNotificationsApi,
  mockInterviewsApi,
  mockReportsApi,
} = vi.hoisted(() => ({
  mockAuthState: {
    user: {
      id: "u1",
      full_name: "Alice Dev",
      email: "alice@example.com",
      role: "user",
      is_verified: true,
      streak_count: 5,
      target_job_role: "Backend Engineer",
      experience_level: "1-3 years",
    } as Record<string, unknown> | null,
    loading: false,
    isAuthenticated: true,
  },
  mockLogin: vi.fn(),
  mockSignup: vi.fn(),
  mockLogout: vi.fn(),
  mockUpdateUser: vi.fn(),
  mockRefreshUser: vi.fn(),
  mockAdminApi: {
    getAuditLogs: vi.fn(),
    cleanupLinkedInRetention: vi.fn(),
  },
  mockDashboardApi: {
    getMetrics: vi.fn(),
  },
  mockSubjectsApi: {
    getAll: vi.fn(),
    getDetail: vi.fn(),
    getQuestions: vi.fn(),
    submitAnswer: vi.fn(),
    getBookmarks: vi.fn(),
    addBookmark: vi.fn(),
    removeBookmark: vi.fn(),
  },
  mockDomainsApi: {
    getAll: vi.fn(),
    getDetail: vi.fn(),
    markExplored: vi.fn(),
    getQuestions: vi.fn(),
    submitAnswer: vi.fn(),
  },
  mockLinkedinApi: {
    analyze: vi.fn(),
    getHistory: vi.fn(),
    getById: vi.fn(),
    downloadPdf: vi.fn(),
  },
  mockResumeApi: {
    analyze: vi.fn(),
    analyzeSample: vi.fn(),
    getHistory: vi.fn(),
    getById: vi.fn(),
    delete: vi.fn(),
    downloadPdf: vi.fn(),
  },
  mockProjectsApi: {
    analyze: vi.fn(),
    analyzeCodebase: vi.fn(),
    list: vi.fn(),
    getById: vi.fn(),
  },
  mockProfileApi: {
    get: vi.fn(),
    update: vi.fn(),
    uploadPhoto: vi.fn(),
  },
  mockSettingsApi: {
    get: vi.fn(),
    update: vi.fn(),
    exportData: vi.fn(),
    deleteAccount: vi.fn(),
  },
  mockNotificationsApi: {
    list: vi.fn(),
    markRead: vi.fn(),
  },
  mockInterviewsApi: {
    start: vi.fn(),
    retryQuestions: vi.fn(),
    answer: vi.fn(),
    followUp: vi.fn(),
    finish: vi.fn(),
    end: vi.fn(),
    resume: vi.fn(),
  },
  mockReportsApi: {
    generate: vi.fn(),
    list: vi.fn(),
    getById: vi.fn(),
    downloadPdf: vi.fn(),
  },
}));

vi.mock("../app/AuthContext", () => ({
  useAuth: () => ({
    user: mockAuthState.user,
    loading: mockAuthState.loading,
    isAuthenticated: mockAuthState.isAuthenticated,
    login: mockLogin,
    signup: mockSignup,
    logout: mockLogout,
    updateUser: mockUpdateUser,
    refreshUser: mockRefreshUser,
  }),
}));

vi.mock("../lib/api", () => ({
  authApi: {
    login: vi.fn(),
    signup: vi.fn(),
    forgotPassword: vi.fn().mockResolvedValue({ message: "Reset sent" }),
    resetPassword: vi.fn().mockResolvedValue({ message: "Password reset" }),
    changePassword: vi.fn().mockResolvedValue({ message: "Changed" }),
    me: vi.fn(),
  },
  adminApi: mockAdminApi,
  dashboardApi: mockDashboardApi,
  subjectsApi: mockSubjectsApi,
  domainsApi: mockDomainsApi,
  linkedinApi: mockLinkedinApi,
  resumeApi: mockResumeApi,
  projectsApi: mockProjectsApi,
  profileApi: mockProfileApi,
  settingsApi: mockSettingsApi,
  notificationsApi: mockNotificationsApi,
  interviewsApi: mockInterviewsApi,
  reportsApi: mockReportsApi,
  evaluationApi: { getBySession: vi.fn() },
}));

import App from "../app/App";
import MockInterviewPage from "../app/pages/MockInterviewPage";
import ProjectAnalyzerPage from "../app/pages/ProjectAnalyzerPage";

function renderRoute(initialPath: string) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <App />
    </MemoryRouter>,
  );
}

describe("Batch 4 Frontend Routing, Guards & API Wiring", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuthState.loading = false;
    mockAuthState.isAuthenticated = true;
    mockAuthState.user = {
      id: "u1",
      full_name: "Alice Dev",
      email: "alice@example.com",
      role: "user",
      is_verified: true,
      streak_count: 5,
      target_job_role: "Backend Engineer",
      experience_level: "1-3 years",
    };
    mockNotificationsApi.list.mockResolvedValue([
      { id: 1, notification_type: "interview", title: "Mock Ready", message: "Your report is ready", is_read: false, created_at: "2026-12-01T10:00:00Z" },
    ]);
    mockNotificationsApi.markRead.mockResolvedValue({ status: "ok", id: 1 });
    mockDashboardApi.getMetrics.mockResolvedValue({
      overall_progress: 64,
      study_streak: 5,
      mock_interviews_done: 2,
      average_interview_score: 82,
      goals_completed: 2,
      total_goals: 5,
      daily_goals: [{ id: "questions", label: "Solve 5 practice questions", completed: 2, target: 5 }],
      line_chart: [{ period: "Mon", questions: 2, interviews: 1 }],
      bar_chart: [{ name: "SQL", progress: 70, color: "#5F8B89", kind: "subject" }],
      pie_chart: [{ name: "Completed", value: 7, color: "#9BAF9C" }],
      radar_chart: [{ metric: "Technical", score: 70 }],
      recent_activity: [{ id: "a1", type: "Quiz", label: "Completed SQL Trees", time: "Today", color: "#9BAF9C" }],
      subject_completion: [{ id: 1, name: "SQL", progress: 70, color: "#5F8B89" }],
      domain_completion: [],
      interview_history: [{ type: "Technical", score: 84, date: "Dec 1", grade: "B", color: "#9BAF9C" }],
      analysis_history: [{ name: "Resume #1", score: 81, type: "Resume", color: "#9BAF9C" }],
    });
    mockAdminApi.getAuditLogs.mockResolvedValue([
      { id: 1, user_id: "u1", action: "login_success", ip_address: "127.0.0.1", created_at: "2026-12-01T10:00:00Z" },
    ]);
    mockAdminApi.cleanupLinkedInRetention.mockResolvedValue({ deleted_count: 1, retention_days: 30 });
    mockSubjectsApi.getAll.mockResolvedValue([
      { id: 7, subject_name: "Data Structures & Algorithms", progress: 40, total_topics: 10, done_topics: 4, streak: 2 },
    ]);
    mockSubjectsApi.getDetail.mockResolvedValue({
      id: 7,
      subject_name: "Data Structures & Algorithms",
      progress: 40,
      total_topics: 10,
      done_topics: 4,
      streak: 2,
      topics: [{ id: 1, name: "Arrays", done: true, q: 10, current: false }],
    });
    mockSubjectsApi.getQuestions.mockResolvedValue([
      { id: 55, question: "Explain QuickSort average time complexity.", difficulty: "Medium", topic_id: 1, options: [], completed: false },
    ]);
    mockSubjectsApi.getBookmarks.mockResolvedValue([]);
    mockSubjectsApi.addBookmark.mockResolvedValue({ question_id: 55, bookmarked: true });
    mockSubjectsApi.submitAnswer.mockResolvedValue({
      is_correct: true,
      score: 88,
      feedback: "Accurate O(n log n) explanation.",
      correct_answer: "O(n log n) average, O(n^2) worst case.",
    });
    mockDomainsApi.getAll.mockResolvedValue([]);
    mockResumeApi.getHistory.mockResolvedValue([
      { id: 3, uploaded_at: "2026-12-01T10:00:00Z", ats_score: 79, ai_feedback: JSON.stringify({ overall_score: 82, ats_score: 79, summary_feedback: "Solid CV" }) },
    ]);
    mockReportsApi.list.mockResolvedValue([
      { id: 42, session_id: 9, target_role: "Backend Engineer", interview_type: "Technical", difficulty: "Medium", overall_score: 86, technical_score: 88, communication_score: 84 },
    ]);
    mockReportsApi.getById.mockResolvedValue({
      id: 42,
      session_id: 9,
      target_role: "Backend Engineer",
      overall_score: 86,
      technical_score: 88,
      communication_score: 84,
      confidence_score: 80,
      strengths: ["Clear SQL", "Good trade-offs", "Structured answers"],
      weaknesses: ["Edge cases", "Latency math", "Caching depth"],
      summary: "Strong overall backend round.",
      question_performance: [],
    });
    mockProfileApi.get.mockResolvedValue({
      id: "u1",
      full_name: "Alice Dev",
      email: "alice@example.com",
      target_job_role: "Backend Engineer",
      experience_level: "1-3 years",
      streak_count: 5,
      role: "user",
      is_verified: true,
    });
    mockProfileApi.update.mockResolvedValue({
      id: "u1",
      full_name: "Alice Updated",
      email: "alice@example.com",
      target_job_role: "Staff Engineer",
      experience_level: "3-5 years",
      streak_count: 5,
      role: "user",
      is_verified: true,
    });
    mockProfileApi.uploadPhoto.mockResolvedValue({ profile_photo: "u1/avatar.png", signed_url: "https://signed.example.com/avatar.png" });
    mockSettingsApi.get.mockResolvedValue({ id: 1, theme: "dark", language: "en", email_notifications: true, push_notifications: true });
    mockSettingsApi.update.mockResolvedValue({ id: 1, theme: "light", language: "hi", email_notifications: true, push_notifications: false });
    mockSettingsApi.exportData.mockResolvedValue({ user: { id: "u1" } });
    mockSettingsApi.deleteAccount.mockResolvedValue({ deleted: true, user_id: "u1" });
  });

  it("includes vercel.json SPA rewrite for all routes to /index.html", () => {
    const parsed = JSON.parse(vercelConfigRaw) as { rewrites: Array<{ source: string; destination: string }> };
    expect(parsed.rewrites[0]).toEqual({ source: "/(.*)", destination: "/index.html" });
  });

  it("renders public Landing, Forgot Password, Reset Password, and protects /dashboard", async () => {
    mockAuthState.isAuthenticated = false;
    mockAuthState.user = null;

    const { unmount } = renderRoute("/");
    expect(await screen.findByText(/Prepare smarter for technical, HR, and domain interviews/i)).toBeInTheDocument();
    expect(document.querySelector('a[href="#"]')).toBeNull();
    unmount();

    const forgot = renderRoute("/forgot-password");
    expect(await screen.findByText("Reset your password")).toBeInTheDocument();
    forgot.unmount();

    const reset = renderRoute("/reset-password");
    expect(await screen.findByText("Set a new password")).toBeInTheDocument();
    reset.unmount();

    renderRoute("/dashboard");
    expect(await screen.findByText(/Welcome back/i)).toBeInTheDocument();
  });

  it("enforces RequireVerified, RequireAdmin, renders 404 on unknown route, and redirects 401 unauthorized events", async () => {
    mockAuthState.user = { ...mockAuthState.user, is_verified: false, role: "user" };
    const unverified = renderRoute("/resume");
    expect(screen.getByText("Email Verification Required")).toBeInTheDocument();
    unverified.unmount();

    mockAuthState.user = { ...mockAuthState.user, is_verified: true, role: "user" };
    const nonAdmin = renderRoute("/admin");
    expect(screen.getByText("403 — Admin Access Required")).toBeInTheDocument();
    nonAdmin.unmount();

    mockAuthState.user = { ...mockAuthState.user, is_verified: true, role: "admin" };
    const admin = renderRoute("/admin");
    expect(await screen.findByText("Admin Security Console")).toBeInTheDocument();
    expect(mockAdminApi.getAuditLogs).toHaveBeenCalled();
    admin.unmount();

    const notFound = renderRoute("/does-not-exist");
    expect(await screen.findByText("Page Not Found")).toBeInTheDocument();
    notFound.unmount();

    renderRoute("/dashboard");
    act(() => {
      mockAuthState.isAuthenticated = false;
      mockAuthState.user = null;
      window.dispatchEvent(new CustomEvent("crackit:unauthorized"));
    });
    expect(await screen.findByText(/Welcome back/i)).toBeInTheDocument();
  });

  it("wires Topbar bell, Ctrl+K search, and footer links", async () => {
    renderRoute("/dashboard");
    expect(document.querySelector('a[href="#"]')).toBeNull();

    // Ctrl+K focuses search input and navigates on Enter
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const searchInput = screen.getByPlaceholderText("Search subjects, domains, pages...");
    expect(document.activeElement).toBe(searchInput);
    fireEvent.change(searchInput, { target: { value: "Settings" } });
    fireEvent.keyDown(searchInput, { key: "Enter" });
    expect(await screen.findByText("Account Settings", {}, { timeout: 4000 })).toBeInTheDocument();

    // Bell button opens notifications page from API
    fireEvent.click(screen.getByRole("button", { name: "Open notifications" }));
    expect(await screen.findByText("Mock Ready")).toBeInTheDocument();

  });

  it("returns 404 for the removed Roadmap route", async () => {
    renderRoute("/roadmap");
    expect(await screen.findByText("Page Not Found")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Roadmap/i })).toBeNull();
  });

  it("wires Subject Prep real question answer + bookmark and LinkedIn analyzer with in-flight guard", async () => {
    const subRender = renderRoute("/subjects");
    await waitFor(() => expect(mockSubjectsApi.getAll).toHaveBeenCalled());
    // Click subject card to enroll/preview, then confirm enrollment to view questions
    fireEvent.click(screen.getByText("Data Structures & Algorithms"));
    fireEvent.click(screen.getByRole("button", { name: /Enroll Now/i }));

    expect((await screen.findAllByText("Explain QuickSort average time complexity.")).length).toBeGreaterThanOrEqual(1);
    fireEvent.click(screen.getByRole("button", { name: "Bookmark question" }));
    await waitFor(() => expect(mockSubjectsApi.addBookmark).toHaveBeenCalledWith(55));

    fireEvent.click(screen.getByRole("button", { name: "Answer" }));
    const textarea = screen.getByPlaceholderText("Write your answer here...");
    fireEvent.change(textarea, { target: { value: "Custom user QuickSort answer" } });
    fireEvent.click(screen.getByRole("button", { name: "Submit Answer" }));
    await waitFor(() => expect(mockSubjectsApi.submitAnswer).toHaveBeenCalledWith(55, "Custom user QuickSort answer"));
    expect(await screen.findByText(/Accurate O\(n log n\) explanation\./i)).toBeInTheDocument();
    subRender.unmount();

    // LinkedIn real API + double-submit guard
    let resolveLi: ((val: unknown) => void) | null = null;
    mockLinkedinApi.analyze.mockImplementation(() => new Promise((r) => { resolveLi = r; }));
    renderRoute("/linkedin");
    const liInput = await screen.findByPlaceholderText(/Paste your LinkedIn summary/i);
    fireEvent.change(liInput, { target: { value: "Senior Engineer\nBuilding scalable APIs" } });
    const analyzeBtn = screen.getByRole("button", { name: /Analyze profile/i });
    fireEvent.click(analyzeBtn);
    expect(mockLinkedinApi.analyze).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveLi?.({
        id: 88,
        profile_score: 82,
        headline_score: 80,
        about_score: 85,
        experience_score: 84,
        skills_score: 78,
        education_score: 80,
        summary: "Great engineering profile.",
        strengths: ["API scale", "Clear headline"],
        weaknesses: ["Metrics"],
        missing_sections: [],
        keyword_suggestions: ["FastAPI"],
        improvement_suggestions: ["Add SLA metrics"],
        tos_warning: "Respect LinkedIn Terms of Service.",
        fallback_used: false,
      });
    });
    expect(await screen.findByText(/Respect LinkedIn Terms of Service/i)).toBeInTheDocument();
    expect(await screen.findByText("Estimated Recruiter Search")).toBeInTheDocument();
    expect(screen.getByText("Estimated Before / After")).toBeInTheDocument();
  });

  it("shows indeterminate progress while a project analysis request is pending", async () => {
    let resolveAnalysis: ((value: unknown) => void) | null = null;
    mockProjectsApi.analyzeCodebase.mockImplementation(
      () => new Promise((resolve) => { resolveAnalysis = resolve; }),
    );
    render(<ProjectAnalyzerPage />);
    const textboxes = screen.getAllByRole("textbox");
    fireEvent.change(textboxes[0], { target: { value: "Sample project" } });
    fireEvent.change(textboxes[1], { target: { value: "A project description with enough detail to satisfy the minimum length requirement." } });
    fireEvent.change(textboxes[2], { target: { value: "https://github.com/example/project" } });
    fireEvent.click(screen.getByRole("button", { name: "Analyze Codebase" }));

    expect(await screen.findByRole("progressbar", { name: "Project analysis in progress" })).toBeInTheDocument();
    expect(screen.queryByText(/\d+%/)).not.toBeInTheDocument();
    await act(async () => {
      resolveAnalysis?.({
        overall_score: 80,
        technical_quality: 78,
        complexity_score: 70,
        resume_value: 82,
        summary: "A clear project summary.",
        strengths: [],
        suggested_improvements: [],
        interview_questions: [],
      });
    });
    expect(await screen.findByText("Project evaluation")).toBeInTheDocument();
  });

  it("wires Reports View handler, Profile save/photo, Settings persistence/delete, and Mock Interview retry/countdown", async () => {
    const repRender = renderRoute("/reports");
    fireEvent.click(await screen.findByRole("button", { name: "View" }, { timeout: 4000 }));
    await waitFor(() => expect(mockReportsApi.getById).toHaveBeenCalledWith(42));
    repRender.unmount();

    const profRender = renderRoute("/profile");
    fireEvent.click(await screen.findByRole("button", { name: /Edit Profile/i }));
    fireEvent.change(screen.getByLabelText("Full Name"), { target: { value: "Alice Updated" } });
    fireEvent.click(screen.getByRole("button", { name: /Save Changes/i }));
    await waitFor(() => expect(mockProfileApi.update).toHaveBeenCalled());
    const photoInput = screen.getByLabelText("Upload profile photo") as HTMLInputElement;
    const pngFile = new File(["png"], "avatar.png", { type: "image/png" });
    fireEvent.change(photoInput, { target: { files: [pngFile] } });
    await waitFor(() => expect(mockProfileApi.uploadPhoto).toHaveBeenCalledWith(pngFile));
    profRender.unmount();

    const setRender = renderRoute("/settings");
    fireEvent.click(await screen.findByText("Appearance"));
    fireEvent.click(screen.getByText("Light Mode"));
    await waitFor(() => expect(mockSettingsApi.update).toHaveBeenCalledWith({ theme: "light" }));
    fireEvent.click(screen.getByText("Danger Zone"));
    fireEvent.click(screen.getByRole("button", { name: "Delete Account" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm Delete" }));
    await waitFor(() => expect(mockSettingsApi.deleteAccount).toHaveBeenCalled());
    expect(mockLogout).toHaveBeenCalled();
    setRender.unmount();

    // Mock Interview durations & saveError + Retry on end failure
    mockInterviewsApi.start.mockResolvedValue({
      session: { id: 99, status: "in_progress" },
      questions: [{ id: 101, question_text: "Explain ACID", sequence_no: 1 }],
      total_questions: 1,
    });
    mockInterviewsApi.finish.mockRejectedValueOnce(new Error("Temporary save failure")).mockResolvedValueOnce({ status: "completed" });
    mockReportsApi.generate.mockResolvedValue({ id: 42 });

    renderRoute("/interview");
    const comboboxes = await screen.findAllByRole("combobox", {}, { timeout: 4000 });
    const durationSelect = comboboxes[2] as HTMLSelectElement;
    const options = Array.from(durationSelect.options).map((o) => o.value);
    expect(options).toEqual(["15 min", "30 min", "45 min", "60 min"]);

    fireEvent.click(screen.getByRole("button", { name: /Start Interview Session/i }));
    expect((await screen.findAllByText("Explain ACID")).length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole("button", { name: /End Interview/i }));
    expect(await screen.findByText("Temporary save failure")).toBeInTheDocument();
    const retryBtn = screen.getByRole("button", { name: "Retry" });
    fireEvent.click(retryBtn);
    await waitFor(() => expect(mockReportsApi.generate).toHaveBeenCalledWith(99));
  });

  it("does not append interim speech-recognition revisions as duplicate answer text", async () => {
    type MockResult = { 0: { transcript: string }; isFinal: boolean };
    type MockEvent = { resultIndex: number; results: MockResult[] };

    class MockSpeechRecognition {
      static instance: MockSpeechRecognition | undefined;
      onresult: ((event: MockEvent) => void) | null = null;
      start = vi.fn();
      stop = vi.fn();

      constructor() {
        MockSpeechRecognition.instance = this;
      }
    }

    const previousSpeechRecognition = Object.getOwnPropertyDescriptor(window, "SpeechRecognition");
    Object.defineProperty(window, "SpeechRecognition", {
      configurable: true,
      value: MockSpeechRecognition,
    });

    mockInterviewsApi.start.mockResolvedValue({
      session: { id: 100, status: "in_progress" },
      questions: [{ id: 101, question_text: "Explain ACID", sequence_no: 1 }],
      total_questions: 1,
    });

    const result = (transcript: string, isFinal: boolean): MockResult => ({
      0: { transcript },
      isFinal,
    });
    const view = render(<MockInterviewPage onFinish={vi.fn()} />);

    try {
      fireEvent.click(await screen.findByRole("button", { name: /Start Interview Session/i }));
      const answerInput = await screen.findByPlaceholderText("Type your answer, or speak using the microphone…");
      const micButton = answerInput.parentElement?.querySelector("button");
      expect(micButton).not.toBeNull();
      if (!micButton) throw new Error("Microphone button was not rendered.");

      fireEvent.click(micButton);
      await waitFor(() => expect(MockSpeechRecognition.instance).toBeDefined());

      act(() => MockSpeechRecognition.instance?.onresult?.({ resultIndex: 0, results: [result("I", false)] }));
      act(() => MockSpeechRecognition.instance?.onresult?.({ resultIndex: 0, results: [result("I aspired", false)] }));
      expect(answerInput).toHaveValue("");

      act(() => MockSpeechRecognition.instance?.onresult?.({ resultIndex: 0, results: [result("I aspired by the job", true)] }));
      expect(answerInput).toHaveValue("I aspired by the job");

      act(() => MockSpeechRecognition.instance?.onresult?.({
        resultIndex: 1,
        results: [result("I aspired by the job", true), result("and improved reliability", true)],
      }));
      expect(answerInput).toHaveValue("I aspired by the job and improved reliability");
    } finally {
      view.unmount();
      if (previousSpeechRecognition) {
        Object.defineProperty(window, "SpeechRecognition", previousSpeechRecognition);
      } else {
        Reflect.deleteProperty(window, "SpeechRecognition");
      }
    }
  });

  it("does not request or render camera video during a mock interview", async () => {
    const getUserMedia = vi.fn().mockRejectedValue(new Error("Camera access should not be requested."));
    const previousMediaDevices = Object.getOwnPropertyDescriptor(navigator, "mediaDevices");
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: { getUserMedia },
    });

    mockInterviewsApi.start.mockResolvedValue({
      session: { id: 101, status: "in_progress" },
      questions: [{ id: 102, question_text: "Explain ACID", sequence_no: 1 }],
      total_questions: 1,
    });

    const view = renderRoute("/interview");
    try {
      fireEvent.click(await screen.findByRole("button", { name: /Start Interview Session/i }));
      await screen.findAllByText("Explain ACID");

      expect(getUserMedia).not.toHaveBeenCalled();
      expect(document.querySelector("video")).toBeNull();
      expect(screen.queryByText("Camera Off")).not.toBeInTheDocument();
      expect(screen.getByRole("button", { name: /Enable Voice Mic/i })).toBeInTheDocument();
    } finally {
      view.unmount();
      if (previousMediaDevices) {
        Object.defineProperty(navigator, "mediaDevices", previousMediaDevices);
      } else {
        Reflect.deleteProperty(navigator, "mediaDevices");
      }
    }
  });

  it("does not create a local score or feedback in offline practice mode", async () => {
    mockInterviewsApi.start.mockRejectedValue(new Error("PGRST204: duration_minutes is missing"));

    const view = render(<MockInterviewPage onFinish={vi.fn()} />);
    try {
      fireEvent.click(await screen.findByRole("button", { name: /Start Interview Session/i }));
      expect(await screen.findByText(/Practice Mode — curated questions only/i)).toBeInTheDocument();
      expect(screen.queryByText(/PGRST204|duration_minutes is missing/i)).not.toBeInTheDocument();

      const answerInput = await screen.findByPlaceholderText("Type your answer, or speak using the microphone…");
      fireEvent.change(answerInput, { target: { value: "A detailed answer about database indexes." } });
      fireEvent.click(screen.getByRole("button", { name: "Send" }));

      expect(await screen.findByRole("alert")).toHaveTextContent(
        "Practice Mode has no AI evaluation. This answer was not scored or saved.",
      );
      expect(screen.queryByText(/AI Feedback \(Score:/)).not.toBeInTheDocument();
      expect(screen.queryByText("AI Answer Evaluation & Review")).not.toBeInTheDocument();
      expect(screen.getByText("PRACTICE")).toBeInTheDocument();
      expect(mockInterviewsApi.answer).not.toHaveBeenCalled();
    } finally {
      view.unmount();
    }
  });

  it("preserves an answer and offers retry when AI evaluation fails", async () => {
    mockInterviewsApi.start.mockResolvedValue({
      session: { id: 102, status: "in_progress" },
      questions: [{ id: 103, question_text: "Explain ACID", sequence_no: 1 }],
      total_questions: 1,
    });
    mockInterviewsApi.answer
      .mockRejectedValueOnce(new Error("Your answer was saved, but AI evaluation failed. Retry to evaluate the saved answer."))
      .mockResolvedValueOnce({
        question_id: 103,
        answer_id: 104,
        evaluation: {
          overall_score: 80,
          rubric: {
            technical_correctness: 80,
            relevance: 80,
            completeness: 80,
            clarity_structure: 80,
          },
          strengths: ["Clear explanation"],
          missing_points: [],
          incorrect_or_unclear_points: [],
          improvement_suggestions: [],
          improved_answer_outline: [],
          recommended_topics: [],
          feedback_summary: "A clear answer.",
        },
        next_question: null,
        completed: true,
      });

    const view = render(<MockInterviewPage onFinish={vi.fn()} />);
    try {
      fireEvent.click(await screen.findByRole("button", { name: /Start Interview Session/i }));
      const answerInput = await screen.findByPlaceholderText("Type your answer, or speak using the microphone…");
      const answer = "Atomicity, consistency, isolation, and durability.";
      fireEvent.change(answerInput, { target: { value: answer } });
      fireEvent.click(screen.getByRole("button", { name: "Send" }));

      expect(await screen.findByRole("alert")).toHaveTextContent("Your answer was saved, but AI evaluation failed.");
      expect(answerInput).toHaveValue(answer);
      expect(screen.getByRole("button", { name: "Retry" })).toBeEnabled();
      expect(screen.queryByText(/AI Feedback \(Score:/)).not.toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Retry" }));
      expect(await screen.findByText(/AI Feedback \(Score: 80\/100\)/)).toBeInTheDocument();
      expect(mockInterviewsApi.answer).toHaveBeenCalledTimes(2);
      expect(mockInterviewsApi.answer).toHaveBeenNthCalledWith(2, {
        session_id: 102,
        question_id: 103,
        answer_text: answer,
      });
    } finally {
      view.unmount();
    }
  });

  it("requests and displays a persisted AI-generated follow-up", async () => {
    mockInterviewsApi.start.mockResolvedValue({
      session: { id: 102, status: "in_progress" },
      questions: [{ id: 103, question_text: "Explain ACID", sequence_no: 1 }],
      total_questions: 1,
    });
    mockInterviewsApi.answer.mockResolvedValue({
      question_id: 103,
      answer_id: 104,
      evaluation: {
        overall_score: 80,
        rubric: {
          technical_correctness: 80,
          relevance: 80,
          completeness: 80,
          clarity_structure: 80,
        },
        strengths: ["Clear explanation"],
        missing_points: [],
        incorrect_or_unclear_points: [],
        improvement_suggestions: [],
        improved_answer_outline: [],
        recommended_topics: [],
        feedback_summary: "A clear answer.",
      },
      next_question: null,
      completed: true,
    });
    mockInterviewsApi.followUp.mockResolvedValue({
      id: 105,
      sequence_no: 2,
      question_text: "How can isolation be maintained during concurrent transactions?",
    });

    const view = render(<MockInterviewPage onFinish={vi.fn()} />);
    try {
      fireEvent.click(await screen.findByRole("button", { name: /Start Interview Session/i }));
      const answerInput = await screen.findByPlaceholderText("Type your answer, or speak using the microphone…");
      fireEvent.change(answerInput, { target: { value: "ACID properties protect transactions." } });
      fireEvent.click(screen.getByRole("button", { name: "Send" }));

      await screen.findByText("AI feedback grounded in your response to this question");
      fireEvent.click(screen.getByRole("button", { name: "Ask AI Follow-up" }));

      expect(await screen.findByText("How can isolation be maintained during concurrent transactions?")).toBeInTheDocument();
      expect(mockInterviewsApi.followUp).toHaveBeenCalledWith(102, 103);
      expect(screen.getByText("Q1 / 2")).toBeInTheDocument();
    } finally {
      view.unmount();
    }
  });

  it("retries AI question generation in the existing curated fallback session", async () => {
    mockInterviewsApi.start.mockResolvedValue({
      session: { id: 102, status: "in_progress" },
      questions: [{ id: 103, question_text: "Explain ACID", sequence_no: 1 }],
      total_questions: 1,
      fallback_used: true,
    });
    mockInterviewsApi.retryQuestions.mockResolvedValue([
      { id: 103, question_text: "Explain database indexing", sequence_no: 1 },
    ]);

    const view = render(<MockInterviewPage onFinish={vi.fn()} />);
    try {
      fireEvent.click(await screen.findByRole("button", { name: /Start Interview Session/i }));
      expect(await screen.findByText(/Gemini AI is unavailable or has reached its usage quota/i)).toBeInTheDocument();

      fireEvent.click(screen.getByRole("button", { name: "Retry AI" }));

      expect(await screen.findAllByText("Explain database indexing")).toHaveLength(2);
      expect(mockInterviewsApi.retryQuestions).toHaveBeenCalledWith(102, "English");
      expect(mockInterviewsApi.start).toHaveBeenCalledTimes(1);
      expect(mockInterviewsApi.end).not.toHaveBeenCalled();
    } finally {
      view.unmount();
    }
  });
});
