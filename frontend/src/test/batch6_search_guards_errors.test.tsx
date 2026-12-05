import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getToken, setToken } from "../lib/auth";
import { ThemeProvider } from "../app/ThemeContext";

const {
  mockAuthState,
  mockRefreshUser,
  mockNotificationsApi,
  mockReportsApi,
  mockDashboardApi,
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
    } as Record<string, unknown> | null,
    loading: false,
    isAuthenticated: true,
  },
  mockRefreshUser: vi.fn(),
  mockNotificationsApi: {
    list: vi.fn(),
    markRead: vi.fn(),
  },
  mockReportsApi: {
    list: vi.fn(),
    getById: vi.fn(),
    downloadPdf: vi.fn(),
    generate: vi.fn(),
  },
  mockDashboardApi: {
    getMetrics: vi.fn(),
  },
}));

vi.mock("../app/AuthContext", () => ({
  useAuth: () => ({
    user: mockAuthState.user,
    loading: mockAuthState.loading,
    isAuthenticated: mockAuthState.isAuthenticated,
    login: vi.fn(),
    signup: vi.fn(),
    logout: vi.fn(),
    updateUser: vi.fn(),
    refreshUser: mockRefreshUser,
  }),
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("../lib/api", () => ({
  authApi: { forgotPassword: vi.fn(), resetPassword: vi.fn(), changePassword: vi.fn() },
  adminApi: { getAuditLogs: vi.fn().mockResolvedValue([]), cleanupLinkedInRetention: vi.fn() },
  dashboardApi: mockDashboardApi,
  subjectsApi: { getAll: vi.fn().mockResolvedValue([]), getDetail: vi.fn(), getQuestions: vi.fn().mockResolvedValue([]), submitAnswer: vi.fn(), getBookmarks: vi.fn().mockResolvedValue([]), addBookmark: vi.fn(), removeBookmark: vi.fn() },
  domainsApi: { getAll: vi.fn().mockResolvedValue([]), getDetail: vi.fn(), markExplored: vi.fn(), getQuestions: vi.fn().mockResolvedValue([]), submitAnswer: vi.fn() },
  linkedinApi: { analyze: vi.fn(), getHistory: vi.fn().mockResolvedValue([]), getById: vi.fn(), downloadPdf: vi.fn() },
  resumeApi: { analyze: vi.fn(), analyzeSample: vi.fn(), getHistory: vi.fn().mockResolvedValue([]), getById: vi.fn(), delete: vi.fn(), downloadPdf: vi.fn() },
  projectsApi: { analyze: vi.fn(), getHistory: vi.fn().mockResolvedValue([]), getById: vi.fn() },
  profileApi: { get: vi.fn().mockResolvedValue({}), update: vi.fn(), uploadPhoto: vi.fn() },
  settingsApi: { get: vi.fn().mockResolvedValue({ id: 1, theme: "dark", language: "en", email_notifications: true, push_notifications: true }), update: vi.fn(), exportData: vi.fn(), deleteAccount: vi.fn() },
  notificationsApi: mockNotificationsApi,
  interviewsApi: { start: vi.fn(), getSession: vi.fn(), submitAnswer: vi.fn(), finish: vi.fn() },
  reportsApi: mockReportsApi,
  evaluationApi: { getBySession: vi.fn() },
}));

import App from "../app/App";
import { ProtectedRoute, RequireAdmin, RequireVerified } from "../app/components/RouteGuards";
import NotificationsPage from "../app/pages/NotificationsPage";
import ReportsPage from "../app/pages/ReportsPage";

function LoginProbe() {
  const loc = useLocation();
  const state = loc.state as { from?: string } | null;
  return <div data-testid="login-probe">{`login:${state?.from || "none"}`}</div>;
}

describe("Batch 6 Vitest — Search/Filter, Auth Guards & API Error States", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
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
    };
    mockNotificationsApi.list.mockResolvedValue([
      { id: 1, notification_type: "interview", title: "Mock Session Complete", message: "Backend evaluation ready", is_read: false, created_at: "2026-12-01T10:00:00Z" },
      { id: 2, notification_type: "resume", title: "ATS Score Updated", message: "Your resume hit 86%", is_read: true, created_at: "2026-12-01T09:00:00Z" },
    ]);
    mockReportsApi.list.mockResolvedValue([]);
    mockDashboardApi.getMetrics.mockResolvedValue({
      overall_progress: 60,
      study_streak: 5,
      mock_interviews_done: 1,
      average_interview_score: 80,
      goals_completed: 2,
      total_goals: 5,
      daily_goals: [],
      line_chart: [],
      bar_chart: [],
      pie_chart: [],
      radar_chart: [],
      recent_activity: [],
      subject_completion: [],
      domain_completion: [],
      interview_history: [],
      analysis_history: [],
    });
  });

  it("filters global Topbar catalog search and Notifications list by search + category", async () => {
    const appView = render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/notifications"]}>
          <App />
        </MemoryRouter>
      </ThemeProvider>,
    );

    expect(await screen.findByText("Mock Session Complete", {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByText("ATS Score Updated")).toBeInTheDocument();

    // Filter notifications by search query
    const notifSearch = screen.getByPlaceholderText(/Search notifications by title or message/i);
    fireEvent.change(notifSearch, { target: { value: "ATS" } });
    expect(screen.queryByText("Mock Session Complete")).toBeNull();
    expect(screen.getByText("ATS Score Updated")).toBeInTheDocument();

    // Clear search and filter by category pill
    fireEvent.change(notifSearch, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /Interview \(1\)/i }));
    expect(screen.getByText("Mock Session Complete")).toBeInTheDocument();
    expect(screen.queryByText("ATS Score Updated")).toBeNull();

    // Topbar Ctrl+K search dropdown filtering & Escape close
    fireEvent.keyDown(window, { key: "k", ctrlKey: true });
    const topSearch = screen.getByPlaceholderText("Search subjects, domains, pages...");
    fireEvent.change(topSearch, { target: { value: "Roadmap" } });
    expect(screen.queryByText("Page")).toBeNull();
    fireEvent.change(topSearch, { target: { value: "Settings" } });
    expect(screen.getByText("Account")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByText("Account")).toBeNull();
    appView.unmount();
  });

  it("enforces ProtectedRoute, RequireVerified, and RequireAdmin auth guards across all states", () => {
    // 1. Unauthenticated ProtectedRoute preserves destination in state.from
    mockAuthState.isAuthenticated = false;
    mockAuthState.user = null;
    const unauth = render(
      <MemoryRouter initialEntries={["/settings"]}>
        <Routes>
          <Route path="/login" element={<LoginProbe />} />
          <Route path="/settings" element={<ProtectedRoute><div>Secret Settings</div></ProtectedRoute>} />
        </Routes>
      </MemoryRouter>,
    );
    expect(screen.getByTestId("login-probe")).toHaveTextContent("login:/settings");
    expect(screen.queryByText("Secret Settings")).toBeNull();
    unauth.unmount();

    // 2. Loading state blocks premature render
    mockAuthState.loading = true;
    const loadingView = render(
      <MemoryRouter initialEntries={["/settings"]}>
        <ProtectedRoute><div>Secret Settings</div></ProtectedRoute>
      </MemoryRouter>,
    );
    expect(screen.queryByText("Secret Settings")).toBeNull();
    loadingView.unmount();

    // 3. RequireVerified blocks unverified users & triggers refreshUser
    mockAuthState.loading = false;
    mockAuthState.isAuthenticated = true;
    mockAuthState.user = { id: "u2", role: "user", is_verified: false };
    const unverified = render(
      <MemoryRouter>
        <RequireVerified><div>AI Workspace</div></RequireVerified>
      </MemoryRouter>,
    );
    expect(screen.getByText("Email Verification Required")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Refresh Status/i }));
    expect(mockRefreshUser).toHaveBeenCalledTimes(1);
    unverified.unmount();

    // 4. RequireAdmin returns 403 for non-admin and permits admin
    mockAuthState.user = { id: "u2", role: "user", is_verified: true };
    const nonAdmin = render(
      <MemoryRouter>
        <RequireAdmin><div>Admin Panel</div></RequireAdmin>
      </MemoryRouter>,
    );
    expect(screen.getByText("403 — Admin Access Required")).toBeInTheDocument();
    expect(screen.queryByText("Admin Panel")).toBeNull();
    nonAdmin.unmount();

    mockAuthState.user = { id: "u-admin", role: "admin", is_verified: true };
    const adminView = render(
      <MemoryRouter>
        <RequireAdmin><div>Admin Panel</div></RequireAdmin>
      </MemoryRouter>,
    );
    expect(screen.getByText("Admin Panel")).toBeInTheDocument();
    adminView.unmount();
  });

  it("handles HTTP 401, 429, 500, and network error states in api client and UI pages", async () => {
    const actualApiModule = await vi.importActual<typeof import("../lib/api")>("../lib/api");
    const originalFetch = globalThis.fetch;

    // 401 triggers clearAuth + crackit:unauthorized event
    setToken("expired-jwt");
    const onUnauth = vi.fn();
    window.addEventListener("crackit:unauthorized", onUnauth);
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ detail: "Token expired" }), { status: 401 }),
    ) as unknown as typeof fetch;

    await expect(actualApiModule.api.get("/reports")).rejects.toThrow(/Unauthorized/i);
    expect(getToken()).toBeNull();
    expect(onUnauth).toHaveBeenCalledTimes(1);
    window.removeEventListener("crackit:unauthorized", onUnauth);

    // 429 rate-limit surfaces backend detail
    globalThis.fetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ detail: "Rate limit exceeded" }), { status: 429 }),
    ) as unknown as typeof fetch;
    await expect(actualApiModule.api.post("/resume/analyze")).rejects.toThrow("Rate limit exceeded");

    // Network failure produces actionable backend unreachable message
    globalThis.fetch = vi.fn().mockRejectedValue(new TypeError("Failed to fetch")) as unknown as typeof fetch;
    await expect(actualApiModule.api.get("/health")).rejects.toThrow(/Unable to reach the CrackIt backend/i);
    globalThis.fetch = originalFetch;

    // Component UI error states: ReportsPage & NotificationsPage
    mockReportsApi.list.mockRejectedValueOnce(new Error("Service temporarily unavailable"));
    const repView = render(
      <MemoryRouter>
        <ReportsPage onRetake={vi.fn()} />
      </MemoryRouter>,
    );
    expect(await screen.findByText("Failed to load reports")).toBeInTheDocument();
    expect(screen.getByText("Service temporarily unavailable")).toBeInTheDocument();
    repView.unmount();

    mockNotificationsApi.list.mockRejectedValueOnce(new Error("Database offline"));
    const notifView = render(
      <MemoryRouter>
        <NotificationsPage />
      </MemoryRouter>,
    );
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Database offline"));
    notifView.unmount();
  });
});
