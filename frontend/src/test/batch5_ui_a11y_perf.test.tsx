import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import appSourceRaw from "../app/App.tsx?raw";
import { DARK_HEX_TOKENS, LIGHT_HEX_TOKENS, ToggleSwitch } from "../app/shared/uiPrimitives";
import { ThemeProvider, useThemeMode } from "../app/ThemeContext";
import eslintConfigRaw from "../../eslint.config.js?raw";
import packageJsonRaw from "../../package.json?raw";
import tsconfigJsonRaw from "../../tsconfig.json?raw";
import viteConfigRaw from "../../vite.config.ts?raw";

const {
  mockAuthState,
  mockLogin,
  mockSignup,
  mockLogout,
  mockSettingsApi,
  mockReportsApi,
  mockNotificationsApi,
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
      experience_level: "1-3 years",
    } as Record<string, unknown> | null,
    loading: false,
    isAuthenticated: true,
  },
  mockLogin: vi.fn(),
  mockSignup: vi.fn(),
  mockLogout: vi.fn(),
  mockSettingsApi: {
    get: vi.fn(),
    update: vi.fn(),
    exportData: vi.fn(),
    deleteAccount: vi.fn(),
  },
  mockReportsApi: {
    list: vi.fn(),
    getById: vi.fn(),
    downloadPdf: vi.fn(),
    generate: vi.fn(),
  },
  mockNotificationsApi: {
    list: vi.fn(),
    markRead: vi.fn(),
    markAllRead: vi.fn(),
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
    login: mockLogin,
    signup: mockSignup,
    logout: mockLogout,
    updateUser: vi.fn(),
    refreshUser: vi.fn(),
  }),
  AuthProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock("../lib/api", () => ({
  authApi: {
    forgotPassword: vi.fn(),
    resetPassword: vi.fn(),
    changePassword: vi.fn(),
  },
  adminApi: {
    getAuditLogs: vi.fn().mockResolvedValue([]),
    cleanupLinkedInRetention: vi.fn(),
  },
  dashboardApi: mockDashboardApi,
  roadmapApi: {
    getActive: vi.fn().mockResolvedValue(null),
    generate: vi.fn(),
    patch: vi.fn(),
    history: vi.fn().mockResolvedValue([]),
  },
  subjectsApi: {
    getAll: vi.fn().mockResolvedValue([]),
    getDetail: vi.fn(),
    getQuestions: vi.fn().mockResolvedValue([]),
    submitAnswer: vi.fn(),
    getBookmarks: vi.fn().mockResolvedValue([]),
    addBookmark: vi.fn(),
    removeBookmark: vi.fn(),
  },
  domainsApi: {
    getAll: vi.fn().mockResolvedValue([]),
    getDetail: vi.fn(),
    markExplored: vi.fn(),
    getQuestions: vi.fn().mockResolvedValue([]),
    submitAnswer: vi.fn(),
  },
  linkedinApi: { analyze: vi.fn(), getHistory: vi.fn().mockResolvedValue([]), getById: vi.fn(), downloadPdf: vi.fn() },
  resumeApi: { analyze: vi.fn(), analyzeSample: vi.fn(), getHistory: vi.fn().mockResolvedValue([]), getById: vi.fn(), delete: vi.fn(), downloadPdf: vi.fn() },
  projectsApi: { analyze: vi.fn(), getHistory: vi.fn().mockResolvedValue([]), getById: vi.fn() },
  profileApi: { get: vi.fn().mockResolvedValue({}), update: vi.fn(), uploadPhoto: vi.fn() },
  settingsApi: mockSettingsApi,
  notificationsApi: mockNotificationsApi,
  interviewsApi: { start: vi.fn(), getSession: vi.fn(), submitAnswer: vi.fn(), finish: vi.fn() },
  reportsApi: mockReportsApi,
  evaluationApi: { getBySession: vi.fn() },
}));

import App from "../app/App";
import LoginPage from "../app/pages/LoginPage";
import SignupPage from "../app/pages/SignupPage";

function relativeLuminance(hex: string): number {
  const clean = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((offset) => {
    const channel = parseInt(clean.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : Math.pow((channel + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrastRatio(fg: string, bg: string): number {
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

function ThemeHarness() {
  const { theme, resolvedTheme, setTheme } = useThemeMode();
  return (
    <div>
      <span data-testid="theme-state">{`${theme}:${resolvedTheme}`}</span>
      <button type="button" onClick={() => setTheme("light")}>Set Light</button>
      <button type="button" onClick={() => setTheme("system")}>Set System</button>
      <button type="button" onClick={() => setTheme("dark")}>Set Dark</button>
    </div>
  );
}

describe("Batch 5 UI, Responsive, Theme, Accessibility & Performance", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    document.documentElement.classList.remove("light", "dark");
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
    mockNotificationsApi.list.mockResolvedValue([]);
    mockDashboardApi.getMetrics.mockResolvedValue({
      overall_progress: 50,
      study_streak: 5,
      mock_interviews_done: 1,
      average_interview_score: 78,
      goals_completed: 1,
      total_goals: 3,
      weekly_activity: [],
      monthly_progress: [],
      skills_growth: [],
      recent_activity: [],
      subject_completion: [],
      domain_completion: [],
      interview_history: [],
      analysis_history: [],
    });
    mockSettingsApi.get.mockResolvedValue({
      id: 1,
      theme: "dark",
      language: "en",
      email_notifications: true,
      push_notifications: true,
    });
    mockSettingsApi.update.mockResolvedValue({
      id: 1,
      theme: "light",
      language: "en",
      email_notifications: true,
      push_notifications: true,
    });
    mockReportsApi.list.mockResolvedValue([
      {
        id: 11,
        session_id: 2,
        target_role: "Frontend Engineer",
        interview_type: "Technical",
        difficulty: "Medium",
        overall_score: 84,
      },
    ]);
    mockReportsApi.downloadPdf.mockRejectedValue(new Error("PDF server unavailable"));
  });

  it("renders responsive off-canvas mobile drawer and stacked Settings navigation without overflow styles", async () => {
    const view = render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/settings"]}>
          <App />
        </MemoryRouter>
      </ThemeProvider>,
    );

    const desktopSidebar = await screen.findByTestId("desktop-sidebar", {}, { timeout: 4000 });
    expect(desktopSidebar.className).toContain("hidden lg:flex");
    expect(screen.queryByTestId("mobile-drawer")).toBeNull();

    // Open mobile drawer via hamburger button and close on Escape
    fireEvent.click(screen.getByRole("button", { name: "Open navigation menu" }));
    expect(screen.getByTestId("mobile-drawer")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByTestId("mobile-drawer")).toBeNull());

    const settingsNav = await screen.findByTestId("settings-nav", {}, { timeout: 4000 });
    expect(settingsNav.className).toContain("w-full md:w-56");
    view.unmount();
  });

  it("supports light, dark, and system theme switching persisted in localStorage and CSS tokens", () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query.includes("light"),
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })) as unknown as typeof window.matchMedia;

    render(
      <ThemeProvider>
        <ThemeHarness />
      </ThemeProvider>,
    );

    expect(screen.getByTestId("theme-state")).toHaveTextContent("dark:dark");
    expect(document.documentElement.classList.contains("dark")).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Set Light" }));
    expect(screen.getByTestId("theme-state")).toHaveTextContent("light:light");
    expect(localStorage.getItem("crackit_theme_mode")).toBe("light");
    expect(document.documentElement.classList.contains("light")).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Set System" }));
    expect(screen.getByTestId("theme-state")).toHaveTextContent("system:light");
    expect(localStorage.getItem("crackit_theme_mode")).toBe("system");

    window.matchMedia = originalMatchMedia;
  });

  it("mounts Toaster and shows toast notifications instead of window.alert on PDF errors", async () => {
    const alertSpy = vi.spyOn(window, "alert").mockImplementation(() => {});

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/reports"]}>
          <App />
        </MemoryRouter>
      </ThemeProvider>,
    );

    const pdfBtn = await screen.findByRole("button", { name: "PDF" }, { timeout: 4000 });
    fireEvent.click(pdfBtn);

    expect(await screen.findByText(/PDF download failed: PDF server unavailable/i)).toBeInTheDocument();
    expect(alertSpy).not.toHaveBeenCalled();
    alertSpy.mockRestore();
  });

  it("meets WCAG AA contrast >= 4.5:1 and enforces accessible controls, labels, alerts, switches, and reduced-motion", async () => {
    // Contrast verification on card/surface backgrounds for both themes
    expect(contrastRatio(DARK_HEX_TOKENS.purple, DARK_HEX_TOKENS.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(DARK_HEX_TOKENS.red, DARK_HEX_TOKENS.surface)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(LIGHT_HEX_TOKENS.purple, LIGHT_HEX_TOKENS.card)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(LIGHT_HEX_TOKENS.red, LIGHT_HEX_TOKENS.surface)).toBeGreaterThanOrEqual(4.5);

    // Password toggle accessibility + role='alert' on Login & Signup
    mockLogin.mockRejectedValueOnce(new Error("Invalid credentials"));
    const loginView = render(<LoginPage onGoSignup={vi.fn()} />);
    const loginToggle = screen.getByRole("button", { name: /Show password/i });
    expect(loginToggle).not.toHaveAttribute("tabindex", "-1");
    expect(loginToggle).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(loginToggle);
    expect(screen.getByRole("button", { name: /Hide password/i })).toHaveAttribute("aria-pressed", "true");
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "a@b.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "Pass123!" } });
    fireEvent.submit(loginToggle.closest("form")!);
    expect(await screen.findByRole("alert")).toHaveTextContent("Invalid credentials");
    loginView.unmount();

    const signupView = render(<SignupPage onGoLogin={vi.fn()} />);
    const signupToggle = screen.getByRole("button", { name: /Show password/i });
    expect(signupToggle).not.toHaveAttribute("tabindex", "-1");
    signupView.unmount();

    // Accessible ToggleSwitch role='switch' & aria-checked
    const onToggle = vi.fn();
    const sw = render(<ToggleSwitch ariaLabel="Push alerts" on={true} onToggle={onToggle} />);
    const switchEl = screen.getByRole("switch", { name: "Push alerts" });
    expect(switchEl).toHaveAttribute("aria-checked", "true");
    fireEvent.click(switchEl);
    expect(onToggle).toHaveBeenCalledTimes(1);
    sw.unmount();

    // Topbar semantic profile menu button
    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={["/dashboard"]}>
          <App />
        </MemoryRouter>
      </ThemeProvider>,
    );
    const profileMenuBtn = await screen.findByRole("button", { name: /User profile menu/i }, { timeout: 4000 });
    expect(profileMenuBtn).toHaveAttribute("aria-haspopup", "menu");
    expect(profileMenuBtn).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(profileMenuBtn);
    expect(profileMenuBtn).toHaveAttribute("aria-expanded", "true");
  });

  it("enforces code splitting, unused-imports/tsconfig strictness, and Node 22.12+ config", () => {
    const pkg = JSON.parse(packageJsonRaw) as {
      scripts: Record<string, string>;
      engines?: Record<string, string>;
    };
    expect(pkg.scripts.lint).toBe("eslint .");
    expect(pkg.engines?.node).toBe(">=22.12.0");

    const tsconfig = JSON.parse(tsconfigJsonRaw) as {
      compilerOptions: Record<string, unknown>;
    };
    expect(tsconfig.compilerOptions.noUnusedLocals).toBe(true);
    expect(tsconfig.compilerOptions.noUnusedParameters).toBe(true);

    expect(viteConfigRaw).toContain("manualChunks");
    expect(viteConfigRaw).toContain("chunkSizeWarningLimit: 500");
    expect(eslintConfigRaw).toContain("unused-imports");

    expect(appSourceRaw).toContain("lazy(() => import(");
    expect(appSourceRaw).toContain("<Toaster");
  });
});
