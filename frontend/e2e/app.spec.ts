import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

function createFakeJwt(payload: Record<string, unknown>): string {
  const encode = (obj: Record<string, unknown>) =>
    Buffer.from(JSON.stringify(obj)).toString("base64url");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode({
    exp: Math.floor(Date.now() / 1000) + 3600,
    ...payload,
  })}.sig`;
}

async function installApiMocks(page: Page) {
  const userObj = {
    id: "e2e-user-1",
    full_name: "E2E Candidate",
    email: "e2e@example.com",
    role: "admin",
    is_verified: true,
    streak_count: 4,
    target_job_role: "Backend Engineer",
    experience_level: "1-3 years",
  };
  const jwt = createFakeJwt({
    sub: userObj.id,
    email: userObj.email,
    role: userObj.role,
    is_verified: true,
  });

  await page.route(/^http:\/\/(localhost|127\.0\.0\.1):8000\/.*/, async (route) => {
    const url = new URL(route.request().url());
    const method = route.request().method();
    const p = url.pathname;

    if (p === "/auth/signup" || p === "/auth/login") {
      return route.fulfill({
        status: p === "/auth/signup" ? 201 : 200,
        contentType: "application/json",
        body: JSON.stringify({ access_token: jwt, token_type: "bearer", user: userObj }),
      });
    }
    if (p === "/auth/me" || p === "/profile") {
      if (method === "PATCH") {
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ...userObj, target_job_role: "Staff Engineer" }) });
      }
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(userObj) });
    }
    if (p === "/auth/admin/audit-logs") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([{ id: 1, user_id: userObj.id, action: "login_success", ip_address: "127.0.0.1", created_at: "2026-12-01T10:00:00Z" }]),
      });
    }
    if (p === "/dashboard/metrics") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          overall_progress: 68,
          study_streak: 4,
          mock_interviews_done: 3,
          average_interview_score: 84,
          goals_completed: 3,
          total_goals: 5,
          weekly_activity: [{ day: "Mon", topics: 2, mock: 1 }],
          monthly_progress: [{ week: "Week 1", progress: 68, target: 75 }],
          skills_growth: [{ month: "Dec", DSA: 72, System: 68, OOP: 78, SQL: 82 }],
          recent_activity: [{ id: "r1", type: "Mock", label: "Completed Technical Round", time: "Today", color: "#7BB5B2" }],
          subject_completion: [{ id: 1, name: "Operating Systems", progress: 65, color: "#7BB5B2" }],
          domain_completion: [{ id: 1, name: "Backend", progress: 70, color: "#93B8D8" }],
          interview_history: [{ type: "Technical", score: 84, date: "Dec 1", grade: "B", color: "#A6C4A7" }],
          analysis_history: [{ name: "Resume #1", score: 82, type: "Resume", color: "#93B8D8" }],
        }),
      });
    }
    if (p === "/resume/analyze") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          success: true,
          resume_id: 101,
          ats_score: 86,
          overall_score: 88,
          ai_feedback: "Strong FastAPI and SQL experience.",
          fallback_used: false,
          persisted: true,
          full_analysis: {
            overall_score: 88,
            ats_score: 86,
            readability_score: 85,
            keyword_match_score: 84,
            summary_feedback: "Strong FastAPI and SQL experience.",
            detected_skills: [{ skill: "Python", category: "Language", confidence: 95 }],
            found_keywords: ["Python", "FastAPI", "SQL"],
            missing_keywords: ["Kubernetes"],
            priority_action_plan: [
              { section: "Experience", action: "Quantify p95 latency wins", potential_gain: 6, impact: "High" },
              { section: "Skills", action: "Group skills by stack", potential_gain: 4, impact: "Medium" },
              { section: "Projects", action: "Include architecture metrics", potential_gain: 5, impact: "High" },
              { section: "Summary", action: "Tailor role summary", potential_gain: 4, impact: "Medium" },
              { section: "Formatting", action: "Keep single column ATS layout", potential_gain: 3, impact: "Low" },
            ],
            sections: {},
          },
        }),
      });
    }
    if (p === "/resume/analyses") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          { id: 101, uploaded_at: "2026-12-01T10:00:00Z", ats_score: 86, ai_feedback: JSON.stringify({ overall_score: 88, ats_score: 86, summary_feedback: "Strong FastAPI and SQL experience." }) },
        ]),
      });
    }
    if (p === "/interview/start") {
      return route.fulfill({
        status: 201,
        contentType: "application/json",
        body: JSON.stringify({
          session: { id: 501, status: "in_progress" },
          questions: [{ id: 601, question_text: "Explain database indexing and B-trees.", sequence_no: 1, category: "Technical" }],
          total_questions: 1,
        }),
      });
    }
    if (p.endsWith("/answer")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          question_id: 601,
          evaluation: {
            overall_score: 85,
            feedback_summary: "Clear explanation of balanced B-tree lookups.",
            strengths: ["Complexity accuracy"],
            missing_points: [],
            improvement_suggestions: ["Mention write amplification"],
            rubric: {
              technical_correctness: 85,
              relevance: 90,
              completeness: 80,
              clarity_structure: 85,
            },
            improved_answer_outline: ["1. Balanced tree height", "2. Page fanout"],
          },
          next_question: null,
        }),
      });
    }
    if (p.endsWith("/end") || p.endsWith("/finish")) {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ status: "completed", session_id: 501 }),
      });
    }
    if (p === "/reports/generate") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          id: 701,
          session_id: 501,
          target_role: "Backend Engineer",
          interview_type: "Technical",
          difficulty: "Medium",
          overall_score: 85,
          technical_score: 86,
          communication_score: 84,
          confidence_score: 82,
          grade: "B",
          summary: "Solid technical depth.",
          strengths: ["Indexing", "Concurrency", "REST"],
          weaknesses: ["Caching", "Sharding", "Edge cases"],
          question_performance: [],
        }),
      });
    }
    if (p === "/reports") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify([
          { id: 701, session_id: 501, target_role: "Backend Engineer", interview_type: "Technical", difficulty: "Medium", overall_score: 85, technical_score: 86, communication_score: 84 },
        ]),
      });
    }
    if (/^\/reports\/\d+\/pdf$/.test(p) || /^\/resume\/analyses\/\d+\/pdf$/.test(p)) {
      return route.fulfill({
        status: 200,
        contentType: "application/pdf",
        headers: { "Content-Disposition": 'attachment; filename="crackit_report.pdf"' },
        body: Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF\n"),
      });
    }
    if (p === "/settings") {
      return route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({ id: 1, theme: "dark", language: "en", email_notifications: true, push_notifications: true }),
      });
    }
    if (p === "/roadmap") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(null) });
    }
    if (p === "/roadmap/history" || p === "/notifications" || p === "/subjects" || p === "/domains" || p === "/linkedin/analyses" || p === "/projects/analyses" || p === "/interview/history") {
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([]) });
    }
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({}) });
  });
}

function attachErrorTrackers(page: Page) {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];
  const httpErrors: string[] = [];
  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => pageErrors.push(err.message));
  page.on("response", (resp) => {
    if (resp.status() >= 400) {
      httpErrors.push(`${resp.status()} ${resp.url()}`);
    }
  });
  return { consoleErrors, pageErrors, httpErrors };
}

test.describe("CrackIt E2E Suite", () => {
  test("register, login, visit every route & interactive controls without console/4xx/5xx errors, plus axe audit", async ({ page }) => {
    test.setTimeout(90_000);
    await installApiMocks(page);
    const { consoleErrors, pageErrors, httpErrors } = attachErrorTrackers(page);

    // 1. Public Landing + Axe scan
    await page.goto("/");
    await expect(page.getByText(/Prepare smarter for technical, HR, and domain interviews/i)).toBeVisible();
    const landingAxe = await new AxeBuilder({ page }).analyze();
    const landingSerious = landingAxe.violations.filter((v) => v.impact === "critical" || v.impact === "serious");
    expect(landingSerious, `Landing axe violations: ${JSON.stringify(landingSerious)}`).toEqual([]);

    // 2. Register flow
    await page.goto("/register");
    await page.getByLabel("Full Name").fill("E2E Candidate");
    await page.getByLabel("Email", { exact: true }).fill("e2e@example.com");
    await page.getByLabel("Password", { exact: true }).fill("StrongPass1!");
    await page.getByRole("button", { name: /Create account/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // 3. Dashboard axe check
    const dashAxe = await new AxeBuilder({ page }).analyze();
    const dashSerious = dashAxe.violations.filter((v) => v.impact === "critical" || v.impact === "serious");
    expect(dashSerious, `Dashboard axe violations: ${JSON.stringify(dashSerious)}`).toEqual([]);

    // 4. Logout & Login flow
    await page.getByRole("button", { name: /User profile menu/i }).click();
    await page.getByRole("menuitem", { name: /Sign out/i }).click();
    await expect(page).toHaveURL(/\/login|\/$/);

    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill("e2e@example.com");
    await page.getByLabel("Password", { exact: true }).fill("StrongPass1!");
    await page.locator("#login-submit").click();
    await expect(page).toHaveURL(/\/dashboard/);

    // 5. Visit every authenticated & public route & verify no broken links/errors
    const routesToCheck = [
      "/dashboard",
      "/resume",
      "/linkedin",
      "/project",
      "/subjects",
      "/domains",
      "/interview",
      "/reports",
      "/roadmap",
      "/profile",
      "/settings",
      "/notifications",
      "/admin",
      "/privacy",
      "/terms",
      "/help",
      "/forgot-password",
      "/reset-password",
      "/non-existent-route-check",
    ];
    for (const r of routesToCheck) {
      await page.goto(r);
      await expect(page.locator("body")).not.toBeEmpty();
      const hashAnchors = await page.locator('a[href="#"]').count();
      expect(hashAnchors).toBe(0);
    }

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(httpErrors).toEqual([]);
  });

  test("resume upload, interview lifecycle, and report PDF export work end-to-end", async ({ page }) => {
    await installApiMocks(page);
    const { consoleErrors, pageErrors, httpErrors } = attachErrorTrackers(page);

    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill("e2e@example.com");
    await page.getByLabel("Password", { exact: true }).fill("StrongPass1!");
    await page.locator("#login-submit").click();
    await expect(page).toHaveURL(/\/dashboard/);

    // Resume upload
    await page.goto("/resume");
    const fileInput = page.locator('input[type="file"]');
    await fileInput.setInputFiles({
      name: "candidate_resume.pdf",
      mimeType: "application/pdf",
      buffer: Buffer.from("%PDF-1.4\n1 0 obj\n<<>>\nendobj\n%%EOF"),
    });
    await page.getByRole("button", { name: /Analyze Selected Resume/i }).click();
    await expect(page.getByText(/Strong FastAPI and SQL experience\./i).first()).toBeVisible();

    // Interview lifecycle
    await page.goto("/interview");
    await page.getByRole("button", { name: /Start Interview Session/i }).click();
    await expect(page.getByText(/Explain database indexing and B-trees\./i).first()).toBeVisible();
    await page.getByPlaceholder(/Type your answer/i).fill("B-trees keep data sorted in balanced pages for O(log n) lookup.");
    await page.getByRole("button", { name: /^Send$/i }).click();
    await expect(page.getByText(/Clear explanation of balanced B-tree lookups\./i)).toBeVisible();
    await page.getByRole("button", { name: /End Interview/i }).click();

    // Report PDF download on /reports
    await page.goto("/reports");
    const pdfBtn = page.getByRole("button", { name: /^PDF$/i }).first();
    await expect(pdfBtn).toBeVisible();
    const [download] = await Promise.all([page.waitForEvent("download"), pdfBtn.click()]);
    expect(download.suggestedFilename()).toContain(".pdf");

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(httpErrors).toEqual([]);
  });

  test("mobile viewports (375x812 and 320x568) render drawer & stacked layout with zero horizontal overflow", async ({ page }) => {
    await installApiMocks(page);
    const { consoleErrors, pageErrors, httpErrors } = attachErrorTrackers(page);

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/login");
    await page.getByLabel("Email", { exact: true }).fill("e2e@example.com");
    await page.getByLabel("Password", { exact: true }).fill("StrongPass1!");
    await page.locator("#login-submit").click();
    await expect(page).toHaveURL(/\/dashboard/);

    const overflow375 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow375).toBe(false);

    await page.getByRole("button", { name: "Open navigation menu" }).click();
    await expect(page.getByTestId("mobile-drawer")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("mobile-drawer")).toBeHidden();

    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/settings");
    await expect(page.getByTestId("settings-nav")).toBeVisible();
    const overflow320 = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow320).toBe(false);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
    expect(httpErrors).toEqual([]);
  });
});
