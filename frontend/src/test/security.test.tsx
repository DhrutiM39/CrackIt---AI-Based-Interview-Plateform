import { render, screen, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ChartStyle, buildSafeChartCss } from "../app/components/ui/chart";
import { isPasswordValid, validatePassword } from "../lib/passwordPolicy";
import LoginPage from "../app/pages/LoginPage";
import SignupPage from "../app/pages/SignupPage";

vi.mock("../app/AuthContext", () => ({
  useAuth: () => ({
    login: vi.fn(),
    signup: vi.fn(),
    logout: vi.fn(),
    user: null,
    loading: false,
    isAuthenticated: false,
  }),
}));

describe("Batch 1 Frontend Security", () => {
  it("sanitizes chart CSS and renders style without dangerouslySetInnerHTML", () => {
    const css = buildSafeChartCss('evil"] { background: url(javascript:alert(1)); }', {
      score: { color: "#5F8B89" },
      injected: { color: "red; } body { display: none" },
    });

    expect(css).toContain("--color-score: #5F8B89;");
    expect(css).not.toContain("javascript:");
    expect(css).not.toContain("display: none");
    expect(css).not.toContain("--color-injected");

    const { container } = render(
      <ChartStyle id="safe-chart" config={{ score: { color: "#5F8B89" } }} />,
    );
    const styleEl = container.querySelector("style");
    expect(styleEl).not.toBeNull();
    expect(styleEl?.textContent).toContain("--color-score: #5F8B89;");
  });

  it("enforces strong password policy (min 8, upper, lower, digit, special)", () => {
    expect(isPasswordValid("short1!")).toBe(false);
    expect(isPasswordValid("alllowercase1!")).toBe(false);
    expect(isPasswordValid("ALLUPPERCASE1!")).toBe(false);
    expect(isPasswordValid("NoNumberHere!")).toBe(false);
    expect(isPasswordValid("NoSpecial123")).toBe(false);
    expect(isPasswordValid("StrongPass1!")).toBe(true);
    expect(validatePassword("weak")).toMatch(/uppercase, lowercase, number, and special/i);
  });

  it("blocks weak password submission on SignupPage", () => {
    render(<SignupPage onGoLogin={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("Full Name"), { target: { value: "Jane Doe" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "jane@example.com" } });
    fireEvent.change(screen.getByLabelText("Password"), { target: { value: "weakpass1" } });
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));

    expect(
      screen.getByText(/Password must be at least 8 characters and include uppercase, lowercase, number, and special character/i),
    ).toBeInTheDocument();
  });

  it("switches to forgot password mode on LoginPage", () => {
    render(<LoginPage onGoSignup={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Forgot password?" }));
    expect(screen.getByText("Reset your password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send reset link" })).toBeInTheDocument();
  });
});
