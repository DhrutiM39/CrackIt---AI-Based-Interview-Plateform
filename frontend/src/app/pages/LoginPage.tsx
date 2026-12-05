import { useEffect, useState, type FormEvent } from "react";
import { Eye, EyeOff, Brain, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";
import { useAuth } from "../AuthContext";
import { authApi } from "../../lib/api";
import { PASSWORD_RULES, validatePassword } from "../../lib/passwordPolicy";

// ─── Design tokens (theme-aware via CSS variables) ────────────────────────────
const C = {
  bg:          "var(--crackit-bg, #0D1724)",
  card:        "var(--crackit-card, #132131)",
  surface:     "var(--crackit-surface, #1A2B3D)",
  border:      "var(--crackit-border, #2A3D52)",
  muted:       "var(--crackit-muted, #B2BFCB)",
  text:        "var(--crackit-text, #EDF2F4)",
  purple:      "var(--crackit-purple, #7BB5B2)",
  cyan:        "var(--crackit-cyan, #93B8D8)",
  green:       "var(--crackit-green, #A6C4A7)",
  red:         "var(--crackit-red, #EF8A87)",
  grad:        "var(--crackit-grad, linear-gradient(135deg, #2C5570 0%, #386F6A 100%))",
  gradSubtle:  "var(--crackit-grad-subtle, linear-gradient(135deg, rgba(123,181,178,.15) 0%, rgba(44,85,112,.16) 100%))",
};

export type LoginMode = "login" | "forgot" | "reset";

interface LoginPageProps {
  onGoSignup: () => void;
  routeMode?: LoginMode;
  onModeChange?: (mode: LoginMode) => void;
  onSuccess?: () => void;
  onGoHome?: () => void;
}

export default function LoginPage({
  onGoSignup,
  routeMode,
  onModeChange,
  onSuccess,
  onGoHome,
}: LoginPageProps) {
  const { login } = useAuth();

  const [mode,       setMode]       = useState<LoginMode>(routeMode ?? "login");
  const [email,      setEmail]      = useState("");
  const [password,   setPassword]   = useState("");
  const [resetToken, setResetToken] = useState("");
  const [newPwd,     setNewPwd]     = useState("");
  const [showPwd,    setShowPwd]    = useState(false);
  const [loading,    setLoading]    = useState(false);
  const [error,      setError]      = useState<string | null>(null);
  const [notice,     setNotice]     = useState<string | null>(null);

  useEffect(() => {
    if (routeMode) {
      setMode(routeMode);
    }
  }, [routeMode]);

  const switchMode = (nextMode: LoginMode) => {
    setError(null);
    setNotice(null);
    setMode(nextMode);
    onModeChange?.(nextMode);
  };

  useEffect(() => {
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const queryParams = new URLSearchParams(window.location.search);
    const token = hashParams.get("access_token") || queryParams.get("access_token") || "";
    const flowType = hashParams.get("type") || queryParams.get("type");
    if (token && flowType === "recovery") {
      setResetToken(token);
      setMode("reset");
    }
  }, []);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (mode === "login") {
        await login(email, password);
        onSuccess?.();
      } else if (mode === "forgot") {
        const res = await authApi.forgotPassword(email.trim());
        setNotice(res.message);
      } else {
        const pwdError = validatePassword(newPwd);
        if (pwdError) {
          setError(pwdError);
          return;
        }
        const res = await authApi.resetPassword(resetToken.trim(), newPwd);
        setNotice(res.message);
        switchMode("login");
        setNewPwd("");
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Request failed. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center p-4"
      style={{ background: C.bg, fontFamily: "'Manrope', sans-serif" }}
    >
      {/* Background glow */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(135deg, rgba(95,139,137,.08), transparent 48%)",
        }}
      />

      <div className="w-full max-w-md relative z-10">
        {/* Logo */}
        <div className="flex items-center justify-center gap-3 mb-8">
          <a
            href="/"
            onClick={(e) => {
              if (onGoHome) {
                e.preventDefault();
                onGoHome();
              }
            }}
            className="flex items-center gap-3"
          >
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center"
              style={{ background: C.grad, boxShadow: "0 8px 24px rgba(3,12,22,.28)" }}
            >
              <Brain size={20} color="white" />
            </div>
            <span
              className="text-2xl font-black"
              style={{
                backgroundImage: C.grad,
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                backgroundClip: "text",
              }}
            >
              CrackIt
            </span>
          </a>
        </div>

        {/* Card */}
        <div
          className="rounded-2xl p-8"
          style={{
            background: C.card,
            border: `1px solid ${C.border}`,
            boxShadow: "0 24px 80px rgba(0,0,0,.5)",
          }}
        >
          <h1
            className="text-2xl font-bold text-white mb-1"
            style={{ lineHeight: 1.3 }}
          >
            {mode === "login"
              ? "Welcome back 👋"
              : mode === "forgot"
              ? "Reset your password"
              : "Set a new password"}
          </h1>
          <p className="text-sm mb-7" style={{ color: C.muted }}>
            {mode === "login"
              ? "Sign in to continue your interview prep journey"
              : mode === "forgot"
              ? "Enter your email to receive a password recovery link"
              : "Choose a strong password for your account"}
          </p>

          {/* Notice */}
          {notice && (
            <div
              className="flex items-start gap-3 rounded-xl p-3.5 mb-5 text-sm"
              style={{
                background: "rgba(155,175,156,.12)",
                border: "1px solid rgba(155,175,156,.35)",
                color: C.green,
              }}
            >
              <CheckCircle2 size={16} className="flex-shrink-0 mt-0.5" />
              <span>{notice}</span>
            </div>
          )}

          {/* Error */}
          {error && (
            <div
              role="alert"
              className="flex items-start gap-3 rounded-xl p-3.5 mb-5 text-sm"
              style={{
                background: "rgba(239,138,135,.12)",
                border: `1px solid ${C.red}`,
                color: C.red,
              }}
            >
              <AlertCircle size={16} className="flex-shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            {mode !== "reset" && (
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="login-email"
                  className="text-sm font-medium"
                  style={{ color: C.text }}
                >
                  Email
                </label>
                <input
                  id="login-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder=""
                  className="w-full px-4 py-3 rounded-xl text-sm outline-none transition-all"
                  style={{
                    background: C.surface,
                    border: `1px solid ${C.border}`,
                    color: C.text,
                    fontFamily: "'Inter', sans-serif",
                  }}
                  onFocus={(e) =>
                    (e.target.style.border = `1px solid ${C.purple}`)
                  }
                  onBlur={(e) =>
                    (e.target.style.border = `1px solid ${C.border}`)
                  }
                />
              </div>
            )}

            {mode === "login" && (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="login-password"
                    className="text-sm font-medium"
                    style={{ color: C.text }}
                  >
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => switchMode("forgot")}
                    className="text-xs font-medium"
                    style={{ color: C.purple }}
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPwd ? "text" : "password"}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder=""
                    className="w-full px-4 py-3 pr-12 rounded-xl text-sm outline-none transition-all"
                    style={{
                      background: C.surface,
                      border: `1px solid ${C.border}`,
                      color: C.text,
                      fontFamily: "'Inter', sans-serif",
                    }}
                    onFocus={(e) =>
                      (e.target.style.border = `1px solid ${C.purple}`)
                    }
                    onBlur={(e) =>
                      (e.target.style.border = `1px solid ${C.border}`)
                    }
                  />
                  <button
                    type="button"
                    aria-label={showPwd ? "Hide password" : "Show password"}
                    aria-pressed={showPwd}
                    onClick={() => setShowPwd(!showPwd)}
                    className="absolute right-3 top-1/2 -translate-y-1/2"
                    style={{ color: C.muted }}
                  >
                    {showPwd ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>
            )}

            {mode === "reset" && (
              <>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="reset-token"
                    className="text-sm font-medium"
                    style={{ color: C.text }}
                  >
                    Recovery Token
                  </label>
                  <input
                    id="reset-token"
                    type="text"
                    required
                    value={resetToken}
                    onChange={(e) => setResetToken(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl text-sm outline-none transition-all"
                    style={{
                      background: C.surface,
                      border: `1px solid ${C.border}`,
                      color: C.text,
                      fontFamily: "'Inter', sans-serif",
                    }}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label
                    htmlFor="reset-password"
                    className="text-sm font-medium"
                    style={{ color: C.text }}
                  >
                    New Password
                  </label>
                  <input
                    id="reset-password"
                    type={showPwd ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={newPwd}
                    onChange={(e) => setNewPwd(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl text-sm outline-none transition-all"
                    style={{
                      background: C.surface,
                      border: `1px solid ${C.border}`,
                      color: C.text,
                      fontFamily: "'Inter', sans-serif",
                    }}
                  />
                  {newPwd.length > 0 && (
                    <div className="flex flex-col gap-1 mt-1">
                      {PASSWORD_RULES.map((rule) => (
                        <div
                          key={rule.label}
                          className="flex items-center gap-2 text-xs"
                          style={{ color: rule.test(newPwd) ? C.green : C.muted }}
                        >
                          <CheckCircle2 size={12} />
                          {rule.label}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Submit */}
            <button
              id="login-submit"
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl text-sm font-semibold text-white transition-all flex items-center justify-center gap-2"
              style={{
                background: loading ? C.surface : C.grad,
                boxShadow: loading ? "none" : "0 8px 20px rgba(3,12,22,.24)",
                cursor: loading ? "not-allowed" : "pointer",
              }}
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" />
                  {mode === "login" ? "Signing in…" : "Submitting…"}
                </>
              ) : mode === "login" ? (
                "Sign in"
              ) : mode === "forgot" ? (
                "Send reset link"
              ) : (
                "Reset password"
              )}
            </button>

            {mode !== "login" && (
              <button
                type="button"
                onClick={() => switchMode("login")}
                className="text-xs font-medium text-center"
                style={{ color: C.muted }}
              >
                Back to sign in
              </button>
            )}
          </form>

          {/* Divider */}
          <div
            className="flex items-center gap-3 my-6"
            style={{ color: C.muted }}
          >
            <div
              className="flex-1 h-px"
              style={{ background: C.border }}
            />
            <span className="text-xs">Don't have an account?</span>
            <div
              className="flex-1 h-px"
              style={{ background: C.border }}
            />
          </div>

          <button
            id="goto-signup"
            onClick={onGoSignup}
            className="w-full py-3 rounded-xl text-sm font-semibold transition-all"
            style={{
              background: "transparent",
              border: `1px solid ${C.border}`,
              color: C.purple,
            }}
            onMouseEnter={(e) =>
              (e.currentTarget.style.borderColor = C.purple)
            }
            onMouseLeave={(e) =>
              (e.currentTarget.style.borderColor = C.border)
            }
          >
            Create an account
          </button>
        </div>

        <p className="text-center text-xs mt-6" style={{ color: C.muted }}>
          AI-Based Interview Preparation · CHARUSAT Semester 5
        </p>
      </div>
    </div>
  );
}
