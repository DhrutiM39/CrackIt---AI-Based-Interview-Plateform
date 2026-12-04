import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { Loader2, MailCheck, ShieldAlert } from "lucide-react";
import { useAuth } from "../AuthContext";

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#0D1724] text-[#EDF2F4]">
        <Loader2 className="animate-spin text-[#5F8B89]" size={32} />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
}

export function RequireVerified({ children }: { children: ReactNode }) {
  const { user, loading, refreshUser } = useAuth();

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center p-8 text-[#EDF2F4]">
        <Loader2 className="animate-spin text-[#5F8B89]" size={28} />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.is_verified === false) {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <div
          className="max-w-md w-full rounded-2xl p-6 text-center space-y-4"
          style={{ background: "#132131", border: "1px solid #2A3D52", color: "#EDF2F4" }}
        >
          <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center" style={{ background: "rgba(198,165,116,.15)", color: "#C6A574" }}>
            <MailCheck size={24} />
          </div>
          <h2 className="text-lg font-bold">Email Verification Required</h2>
          <p className="text-sm" style={{ color: "#9EACBA" }}>
            Please verify your email address before using AI analysis, quizzes, roadmap generation, or mock interview tools.
          </p>
          <button
            type="button"
            onClick={() => void refreshUser()}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white"
            style={{ background: "linear-gradient(135deg, #31536D 0%, #477773 100%)" }}
          >
            I verified my email — Refresh Status
          </button>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center p-8 text-[#EDF2F4]">
        <Loader2 className="animate-spin text-[#5F8B89]" size={28} />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  if (user.role !== "admin") {
    return (
      <div className="flex flex-1 items-center justify-center p-6">
        <div
          className="max-w-md w-full rounded-2xl p-6 text-center space-y-3"
          style={{ background: "#132131", border: "1px solid #2A3D52", color: "#EDF2F4" }}
        >
          <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center" style={{ background: "rgba(201,107,104,.15)", color: "#C96B68" }}>
            <ShieldAlert size={24} />
          </div>
          <h2 className="text-lg font-bold">403 — Admin Access Required</h2>
          <p className="text-sm" style={{ color: "#9EACBA" }}>
            This area is restricted to platform administrators.
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
