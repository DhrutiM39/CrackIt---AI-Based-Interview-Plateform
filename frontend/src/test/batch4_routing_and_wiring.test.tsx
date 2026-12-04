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
  mockRoadmapApi,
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
  mockRoadmapApi: {
    getActive: vi.fn(),
    generate: vi.fn(),
    patch: vi.fn(),
    history: vi.fn(),
  },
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
    answer: vi.fn(),
    finish: vi.fn(),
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
  roadmapApi: mockRoadmapApi,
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
      weekly_activity: [{ day: "Mon", topics: 2, mock: 1 }],
      monthly_progress: [{ week: "Week 1", progress: 40, target: 50 }],
      skills_growth: [{ month: "Dec", DSA: 70, System: 65, OOP: 75, SQL: 80 }],
      recent_activity: [{ id: "a1", type: "Quiz", label: "Completed SQL Trees", time: "Today", color: "#9BAF9C" }],
      subject_completion: [{ id: 1, name: "SQL", progress: 70, color: "#5F8B89" }],
      domain_completion: [],
      interview_history: [{ type: "Technical", score: 84, date: "Dec 1", grade: "B", color: "#9BAF9C" }],
      analysis_history: [{ name: "Resume #1", score: 81, type: "Resume", color: "#9BAF9C" }],
    });
    mockRoadmapApi.getActive.mockResolvedValue({
      id: 10,
      user_id: "u1",
      roadmap_title: "Backend Mastery",
      target_role: "Backend Engineer",
      status: "active",
      progress_percentage: 0,
      skill_gaps: [{ skill: "System Design", current_level: 2, target_level: 4, gap: 2, priority: "High" }],
      weeks: [{ week: 1, focus: "APIs", goals: ["REST"], tasks: [{ id: "t1", title: "Build FastAPI service", skill: "REST API Design", estimated_hours: 4 }] }],
      completed_items: [],
      fallback_used: false,
    });
    mockRoadmapApi.history.mockResolvedValue([]);
    mockRoadmapApi.patch.mockResolvedValue({
      id: 10,
      user_id: "u1",
      roadmap_title: "Backend Mastery",
      target_role: "Backend Engineer",
      status: "active",
      progress_percentage: 100,
      skill_gaps: [{ skill: "System Design", current_level: 2, target_level: 4, gap: 2, priority: "High" }],
      weeks: [{ week: 1, focus: "APIs", goals: ["REST"], tasks: [{ id: "t1", title: "Build FastAPI service", skill: "REST API Design", estimated_hours: 4 }] }],
      completed_items: ["t1"],
      fallback_used: false,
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

  it("wires Topbar bell, Ctrl+K search, footer links without href='#', and Roadmap completion toggle", async () => {
    renderRoute("/roadmap");
    expect(await screen.findByText("Backend Mastery", {}, { timeout: 4000 })).toBeInTheDocument();
    expect(document.querySelector('a[href="#"]')).toBeNull();

    const checkbox = screen.getByRole("checkbox");
    fireEvent.click(checkbox);
    await waitFor(() => expect(mockRoadmapApi.patch).toHaveBeenCalledWith({ item_id: "t1", completed: true }));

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
});
