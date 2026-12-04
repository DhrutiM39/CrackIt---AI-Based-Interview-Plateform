import { Link } from "react-router";
import { ArrowRight, BookOpen, Brain, CheckCircle2, FileText, Map, Mic, Shield } from "lucide-react";
import { useAuth } from "../AuthContext";
import { C, withAlpha } from "../shared/uiPrimitives";

export default function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen flex flex-col" style={{ background: C.bg, color: C.text, fontFamily: "'Inter', sans-serif" }}>
      <header className="px-6 py-4 flex items-center justify-between max-w-6xl mx-auto w-full" style={{ borderBottom: `1px solid ${C.border}` }}>
        <Link to="/" className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: C.grad }}>
            <Brain size={18} color="white" />
          </div>
          <span className="font-black text-lg text-white">CrackIt</span>
        </Link>
        <nav className="flex items-center gap-3">
          {isAuthenticated ? (
            <Link to="/dashboard" className="px-4 py-2 rounded-xl text-sm font-semibold text-white flex items-center gap-1.5" style={{ background: C.grad }}>
              Open Dashboard <ArrowRight size={14} />
            </Link>
          ) : (
            <>
              <Link to="/login" className="px-4 py-2 rounded-xl text-sm font-medium hover:text-white" style={{ color: C.muted }}>
                Sign in
              </Link>
              <Link to="/register" className="px-4 py-2 rounded-xl text-sm font-semibold text-white" style={{ background: C.grad }}>
                Get Started
              </Link>
            </>
          )}
        </nav>
      </header>

      <main className="flex-1 max-w-6xl mx-auto w-full px-6 py-14 space-y-14">
        <section className="text-center max-w-3xl mx-auto space-y-6">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold" style={{ background: withAlpha(C.purple, "24"), color: C.cyan, border: `1px solid ${C.border}` }}>
            AI Interview Preparation Platform
          </span>
          <h1 className="text-4xl md:text-5xl font-black text-white leading-tight">
            Prepare smarter for technical, HR, and domain interviews.
          </h1>
          <p className="text-base md:text-lg" style={{ color: C.muted }}>
            Analyze your resume, LinkedIn profile, and codebase, build a personalized 20+ skill learning roadmap, and practice timed AI mock interviews with rubric-backed evaluation reports.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link to={isAuthenticated ? "/dashboard" : "/register"} className="px-6 py-3 rounded-xl text-sm font-bold text-white flex items-center gap-2" style={{ background: C.grad }}>
              {isAuthenticated ? "Go to Dashboard" : "Create Free Account"} <ArrowRight size={15} />
            </Link>
            {!isAuthenticated && (
              <Link to="/login" className="px-6 py-3 rounded-xl text-sm font-semibold" style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }}>
                Sign In
              </Link>
            )}
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { icon: <FileText size={18} />, title: "Resume & Profile Audits", desc: "ATS checks, PDF feedback reports, and LinkedIn and project codebase reviews." },
            { icon: <BookOpen size={18} />, title: "Subjects & Domains", desc: "Curated topics, bookmarks, and AI answer feedback across core CS and roles." },
            { icon: <Map size={18} />, title: "Personalized Roadmap", desc: "Assess 20+ skills to generate an editable week-by-week gap closure plan." },
            { icon: <Mic size={18} />, title: "Timed Mock Interviews", desc: "15 to 60 minute AI interviews with confidence, communication, and technical scores." },
          ].map((item) => (
            <div key={item.title} className="p-5 rounded-2xl space-y-2.5" style={{ background: C.card, border: `1px solid ${C.border}` }}>
              <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: C.surface, color: C.purple }}>
                {item.icon}
              </div>
              <h2 className="text-sm font-bold text-white">{item.title}</h2>
              <p className="text-xs leading-relaxed" style={{ color: C.muted }}>{item.desc}</p>
            </div>
          ))}
        </section>

        <section className="p-6 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-4" style={{ background: C.card, border: `1px solid ${C.border}` }}>
          <div className="flex items-center gap-3">
            <Shield size={20} style={{ color: C.green }} />
            <div>
              <div className="text-sm font-bold text-white">Verified Accounts & Private Storage</div>
              <div className="text-xs" style={{ color: C.muted }}>Signed storage URLs, immutable interview reports, and full JSON data export.</div>
            </div>
          </div>
          <div className="flex items-center gap-4 text-xs" style={{ color: C.green }}>
            <span className="flex items-center gap-1"><CheckCircle2 size={14} /> Free tier quotas included</span>
          </div>
        </section>
      </main>

      <footer className="px-6 py-4 flex flex-wrap items-center justify-between max-w-6xl mx-auto w-full gap-4" style={{ borderTop: `1px solid ${C.border}` }}>
        <span className="text-xs" style={{ color: C.muted }}>(c) 2026 CrackIt | AI Interview Prep Platform</span>
        <div className="flex gap-5 text-xs">
          <Link to="/privacy" style={{ color: C.muted }} className="hover:text-white">Privacy Policy</Link>
          <Link to="/terms" style={{ color: C.muted }} className="hover:text-white">Terms of Service</Link>
          <Link to="/help" style={{ color: C.muted }} className="hover:text-white">Help Center</Link>
        </div>
      </footer>
    </div>
  );
}
