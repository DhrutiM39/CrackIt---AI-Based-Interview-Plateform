import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import { Routes, Route, Navigate, Link, useNavigate, useLocation } from "react-router";
import {
  ArrowRight, Bell, BookOpen, ChevronDown, ChevronLeft, ChevronRight,
  ClipboardList, FileText, Flame, FolderOpen, GraduationCap, Home,
  Linkedin, Loader2, Lock, Map, Menu, Mic, Search, Settings, Shield,
  Sparkles, Target, User, X, Check,
} from "lucide-react";
import { useAuth } from "./AuthContext";
import { ProtectedRoute, RequireVerified, RequireAdmin } from "./components/RouteGuards";
import { Toaster } from "./components/ui/sonner";
import { notificationsApi } from "../lib/api";
import { C, withAlpha } from "./shared/uiPrimitives";
import { DOMAINS, SUBJECTS } from "./shared/prepData";

const LandingPage = lazy(() => import("./pages/LandingPage"));
const LoginPage = lazy(() => import("./pages/LoginPage"));
const SignupPage = lazy(() => import("./pages/SignupPage"));
const InfoPage = lazy(() => import("./pages/InfoPage"));
const RoadmapPage = lazy(() => import("./pages/RoadmapPage"));
const AdminConsolePage = lazy(() => import("./pages/AdminConsolePage"));
const ProgressDashboardPage = lazy(() => import("./pages/DashboardPage"));
const ResumeAnalyzerPage = lazy(() => import("./pages/ResumeAnalyzerPage"));
const LinkedInAnalyzerPage = lazy(() => import("./pages/LinkedInAnalyzerPage"));
const ProjectAnalyzerPage = lazy(() => import("./pages/ProjectAnalyzerPage"));
const SubjectPrepPage = lazy(() => import("./pages/SubjectPrepPage"));
const DomainPrepPage = lazy(() => import("./pages/DomainPrepPage"));
const MockInterviewPage = lazy(() => import("./pages/MockInterviewPage"));
const ReportsRouteWrapper = lazy(() =>
  import("./pages/ReportsPage").then((m) => ({ default: m.ReportsRouteWrapper })),
);
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const SettingsPage = lazy(() => import("./pages/SettingsPage"));
const NotificationsPage = lazy(() => import("./pages/NotificationsPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));

function PageLoader() {
  return (
    <div className="flex flex-1 items-center justify-center p-12" style={{ color: C.purple }}>
      <Loader2 size={28} className="animate-spin" aria-label="Loading page" />
    </div>
  );
}

const NAV = [
  { id: "dashboard", path: "/dashboard", label: "Dashboard", icon: Home },
  { id: "resume", path: "/resume", label: "Resume Analyzer", icon: FileText },
  { id: "linkedin", path: "/linkedin", label: "LinkedIn Analyzer", icon: Linkedin },
  { id: "project", path: "/project", label: "Project Analyzer", icon: FolderOpen },
  { id: "subjects", path: "/subjects", label: "Subject Prep", icon: BookOpen },
  { id: "domains", path: "/domains", label: "Domain Prep", icon: GraduationCap },
  { id: "interview", path: "/interview", label: "Mock Interview", icon: Mic },
  { id: "reports", path: "/reports", label: "Reports", icon: ClipboardList },
  { id: "roadmap", path: "/roadmap", label: "Roadmap", icon: Map },
];

const NAV2 = [
  { id: "notifications", path: "/notifications", label: "Notifications", icon: Bell },
  { id: "profile", path: "/profile", label: "Profile", icon: User },
  { id: "settings", path: "/settings", label: "Settings", icon: Settings },
];

const QUICK_SEARCH_ITEMS = [
  ...NAV.map((n) => ({ label: n.label, path: n.path, group: "Page" })),
  ...NAV2.map((n) => ({ label: n.label, path: n.path, group: "Account" })),
];

function SidebarContent({
  col,
  activePath,
  onNav,
  onToggleCollapse,
  onCloseMobile,
}: {
  col: boolean;
  activePath: string;
  onNav: (path: string) => void;
  onToggleCollapse?: () => void;
  onCloseMobile?: () => void;
}) {
  const { user } = useAuth();
  const navItems =
    user?.role === "admin"
      ? [...NAV, { id: "admin", path: "/admin", label: "Admin Console", icon: Shield }]
      : NAV;

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center gap-3 px-4 py-5" style={{ borderBottom: `1px solid ${C.border}` }}>
        <Link to="/dashboard" onClick={onCloseMobile} className="flex items-center gap-3 min-w-0">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
            style={{ background: C.grad, boxShadow: "0 2px 12px rgba(49,83,109,.4)" }}
          >
            <svg width={18} height={18} viewBox="0 0 18 18" fill="none" aria-hidden="true">
              <path d="M11 2L5 10h5l-2 6 8-9h-5.5L11 2z" fill="white" strokeLinejoin="round" />
            </svg>
          </div>
          {!col && (
            <span
              className="font-black text-sm whitespace-nowrap"
              style={{ backgroundImage: C.grad, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}
            >
              CrackIt
            </span>
          )}
        </Link>
        {onToggleCollapse && (
          <button
            type="button"
            aria-label="Toggle sidebar"
            onClick={onToggleCollapse}
            className="ml-auto flex-shrink-0 hidden lg:inline-flex"
            style={{ color: C.muted }}
          >
            {col ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
          </button>
        )}
        {onCloseMobile && (
          <button
            type="button"
            aria-label="Close navigation drawer"
            onClick={onCloseMobile}
            className="ml-auto flex-shrink-0 lg:hidden"
            style={{ color: C.muted }}
          >
            <X size={18} />
          </button>
        )}
      </div>

      <nav aria-label="Primary navigation" className="flex-1 py-4 space-y-0.5 px-2 overflow-y-auto" style={{ scrollbarWidth: "none" }}>
        {navItems.map((item) => {
          const Icon = item.icon;
          const isA = activePath === item.path || (item.path !== "/dashboard" && activePath.startsWith(`${item.path}/`));
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNav(item.path);
                onCloseMobile?.();
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-left ${isA ? "sidebar-active" : ""}`}
              style={{ background: isA ? C.gradSubtle : "transparent", border: "1px solid transparent" }}
            >
              <Icon size={16} style={{ color: isA ? C.purple : C.muted, flexShrink: 0 }} />
              {!col && <span className="text-sm font-medium truncate" style={{ color: isA ? C.text : C.muted }}>{item.label}</span>}
            </button>
          );
        })}
      </nav>

      <div className="py-4 space-y-0.5 px-2" style={{ borderTop: `1px solid ${C.border}` }}>
        {NAV2.map((item) => {
          const Icon = item.icon;
          const isA = activePath === item.path;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onNav(item.path);
                onCloseMobile?.();
              }}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all text-left ${isA ? "sidebar-active" : ""}`}
              style={{ background: isA ? C.gradSubtle : "transparent" }}
            >
              <Icon size={16} style={{ color: isA ? C.purple : C.muted, flexShrink: 0 }} />
              {!col && <span className="text-sm font-medium" style={{ color: isA ? C.text : C.muted }}>{item.label}</span>}
            </button>
          );
        })}
        {!col && user && (
          <Link
            to="/profile"
            onClick={onCloseMobile}
            className="flex items-center gap-3 px-3 py-3 mt-2 rounded-xl hover:opacity-90"
            style={{ background: C.surface }}
          >
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white flex-shrink-0"
              style={{ background: C.grad }}
            >
              {user.full_name?.charAt(0).toUpperCase() || "U"}
            </div>
            <div className="flex-1 overflow-hidden">
              <div className="text-xs font-semibold truncate" style={{ color: C.text }}>{user.full_name}</div>
              <div className="text-xs truncate" style={{ color: C.muted }}>{user.target_job_role || "Student"}</div>
            </div>
            <div className="w-2 h-2 rounded-full" style={{ background: C.green }} />
          </Link>
        )}
      </div>
    </div>
  );
}

function Sidebar({
  col,
  mobileOpen,
  activePath,
  onNav,
  onToggleCollapse,
  onCloseMobile,
}: {
  col: boolean;
  mobileOpen: boolean;
  activePath: string;
  onNav: (path: string) => void;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
}) {
  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseMobile();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      {/* Desktop persistent sidebar (lg+) */}
      <aside
        data-testid="desktop-sidebar"
        className="hidden lg:flex flex-col h-full transition-all duration-300 flex-shrink-0"
        style={{ width: col ? 64 : 240, background: C.card, borderRight: `1px solid ${C.border}` }}
      >
        <SidebarContent col={col} activePath={activePath} onNav={onNav} onToggleCollapse={onToggleCollapse} />
      </aside>

      {/* Mobile off-canvas drawer (< lg) */}
      {mobileOpen && (
        <div
          data-testid="mobile-drawer"
          className="fixed inset-0 z-50 lg:hidden"
        >
          <div
            className="absolute inset-0 bg-black/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside
            className="relative w-64 max-w-[80vw] h-full"
            style={{ background: C.card, borderRight: `1px solid ${C.border}` }}
          >
            <SidebarContent col={false} activePath={activePath} onNav={onNav} onCloseMobile={onCloseMobile} />
          </aside>
        </div>
      )}
    </>
  );
}

function Topbar({ onToggleMobileDrawer, onNav }: { onToggleMobileDrawer: () => void; onNav: (path: string) => void }) {
  const [profileOpen, setProfileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchFocused, setSearchFocused] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const { user, logout } = useAuth();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
        setSearchFocused(true);
      } else if (e.key === "Escape") {
        setSearchFocused(false);
        setProfileOpen(false);
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  useEffect(() => {
    notificationsApi.list({ limit: 20, offset: 0 })
      .then((list) => setUnreadCount(list.filter((n) => !n.is_read).length))
      .catch(() => {});
  }, []);

  const searchCatalog = [
    ...QUICK_SEARCH_ITEMS,
    ...SUBJECTS.map((s) => ({ label: `${s.name} (Subject)`, path: "/subjects", group: "Subject" })),
    ...DOMAINS.map((d) => ({ label: `${d.name} (Domain)`, path: "/domains", group: "Domain" })),
  ];
  const filteredResults = searchQuery.trim()
    ? searchCatalog.filter((item) => item.label.toLowerCase().includes(searchQuery.trim().toLowerCase())).slice(0, 6)
    : [];

  return (
    <header
      className="flex items-center gap-2 sm:gap-4 px-3 sm:px-6 py-3.5 flex-shrink-0 min-w-0"
      style={{ background: C.card, borderBottom: `1px solid ${C.border}`, zIndex: 20 }}
    >
      <button
        type="button"
        aria-label="Open navigation menu"
        className="lg:hidden p-1.5 rounded-lg flex-shrink-0"
        onClick={onToggleMobileDrawer}
        style={{ color: C.muted }}
      >
        <Menu size={20} />
      </button>

      <div className="flex-1 min-w-0 max-w-md relative">
        <label htmlFor="topbar-search" className="sr-only">Search subjects, domains, pages</label>
        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" style={{ color: C.muted }} />
        <input
          id="topbar-search"
          ref={searchInputRef}
          value={searchQuery}
          onFocus={() => setSearchFocused(true)}
          onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setSearchFocused(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && filteredResults.length > 0) {
              e.preventDefault();
              onNav(filteredResults[0].path);
              setSearchQuery("");
              setSearchFocused(false);
            }
          }}
          placeholder="Search subjects, domains, pages..."
          className="w-full pl-9 pr-14 py-2 rounded-xl text-sm outline-none"
          style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text, fontFamily: "'Inter',sans-serif" }}
        />
        <span className="hidden sm:inline-block absolute right-3 top-1/2 -translate-y-1/2 text-xs px-1.5 py-0.5 rounded" style={{ background: C.border, color: C.muted }}>
          Ctrl K
        </span>
        {searchFocused && filteredResults.length > 0 && (
          <div
            className="absolute left-0 right-0 top-11 rounded-xl p-1.5 z-50"
            style={{ background: C.card, border: `1px solid ${C.border}`, boxShadow: "0 16px 40px rgba(0,0,0,.35)" }}
          >
            {filteredResults.map((res) => (
              <button
                key={`${res.group}-${res.label}`}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onNav(res.path);
                  setSearchQuery("");
                  setSearchFocused(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-xs hover:bg-white/5 flex items-center justify-between"
              >
                <span className="font-medium" style={{ color: C.text }}>{res.label}</span>
                <span style={{ color: C.muted }}>{res.group}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex items-center gap-2 ml-auto flex-shrink-0">
        <div
          className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl"
          style={{ background: withAlpha(C.amber, "1A"), border: `1px solid ${withAlpha(C.amber, "4D")}` }}
        >
          <Flame size={14} style={{ color: C.amber }} />
          <span className="text-xs font-bold" style={{ color: C.amber }}>{user?.streak_count || 0} day streak</span>
        </div>

        <button
          type="button"
          aria-label="Open notifications"
          onClick={() => onNav("/notifications")}
          className="relative w-9 h-9 rounded-xl flex items-center justify-center hover:opacity-90"
          style={{ background: C.surface, border: `1px solid ${C.border}` }}
        >
          <Bell size={16} style={{ color: C.muted }} />
          {unreadCount > 0 && <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full" style={{ background: C.red }} />}
        </button>

        <div className="relative">
          <button
            type="button"
            aria-expanded={profileOpen}
            aria-haspopup="menu"
            onClick={() => setProfileOpen(!profileOpen)}
            className="flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-xl cursor-pointer"
            style={{ background: C.surface, border: `1px solid ${C.border}` }}
          >
            <div aria-hidden="true" className="w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold text-white" style={{ background: C.grad }}>
              {user?.full_name?.charAt(0).toUpperCase() || "U"}
            </div>
            <span className="hidden sm:block text-sm font-medium" style={{ color: C.text }}>{user?.full_name?.split(" ")[0] || "User"}</span>
            <span className="sr-only"> User profile menu</span>
            <ChevronDown aria-hidden="true" size={14} style={{ color: C.muted }} />
          </button>
          {profileOpen && (
            <div
              role="menu"
              className="absolute right-0 top-12 w-48 rounded-xl p-2 z-50"
              style={{ background: C.card, border: `1px solid ${C.border}`, boxShadow: "0 10px 40px rgba(0,0,0,.35)" }}
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setProfileOpen(false);
                  onNav("/profile");
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-white/5 transition-colors flex items-center gap-2"
                style={{ color: C.text }}
              >
                <User size={14} /> Profile
              </button>
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setProfileOpen(false);
                  logout();
                  onNav("/login");
                }}
                className="w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-white/5 transition-colors flex items-center gap-2"
                style={{ color: C.text }}
              >
                <Lock size={14} /> Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}

function Footer() {
  return (
    <footer
      className="px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 flex-shrink-0"
      style={{ borderTop: `1px solid ${C.border}`, background: C.card }}
    >
      <Link to="/dashboard" className="flex items-center gap-2">
        <svg width={12} height={12} viewBox="0 0 18 18" fill="none" aria-hidden="true">
          <path d="M11 2L5 10h5l-2 6 8-9h-5.5L11 2z" fill="url(#footerGrad)" />
          <defs>
            <linearGradient id="footerGrad" x1="0" y1="0" x2="1" y2="1">
              <stop stopColor="#7BB5B2" />
              <stop offset="1" stopColor="#93B8D8" />
            </linearGradient>
          </defs>
        </svg>
        <span className="text-xs font-semibold" style={{ backgroundImage: C.grad, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>
          CrackIt
        </span>
        <span className="text-xs" style={{ color: C.muted }}>(c) 2026 | All rights reserved.</span>
      </Link>
      <nav aria-label="Footer navigation" className="flex flex-wrap gap-4">
        <Link to="/privacy" className="text-xs hover:underline" style={{ color: C.muted }}>Privacy Policy</Link>
        <Link to="/terms" className="text-xs hover:underline" style={{ color: C.muted }}>Terms of Service</Link>
        <Link to="/help" className="text-xs hover:underline" style={{ color: C.muted }}>Help Center</Link>
      </nav>
    </footer>
  );
}

const ONBOARDING_STEPS = [
  { id: "welcome", title: "Welcome to CrackIt!", subtitle: "Let's set up your profile so we can personalise your interview prep journey.", icon: <Sparkles size={28} />, color: C.purple },
  { id: "personal", title: "Tell us about yourself", subtitle: "Add basic info so your profile feels complete and professional.", icon: <User size={28} />, color: C.cyan },
  { id: "resume", title: "Upload your Resume & LinkedIn", subtitle: "AI will analyse them and give you personalised feedback.", icon: <FileText size={28} />, color: C.green },
  { id: "goals", title: "Set your career goal", subtitle: "Choose a career domain and explore its focused preparation plan.", icon: <Target size={28} />, color: C.amber },
];

function OnboardingModal({ onComplete, onNavigate }: { onComplete: () => void; onNavigate: (page: string) => void }) {
  const { user } = useAuth();
  const [step, setStep] = useState(0);
  const current = ONBOARDING_STEPS[step];
  const isLast = step === ONBOARDING_STEPS.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: "rgba(13,23,36,0.88)", backdropFilter: "blur(12px)" }}>
      <div className="w-full max-w-lg rounded-2xl p-6 sm:p-8 relative" style={{ background: C.card, border: `1px solid ${C.border}`, boxShadow: "0 32px 80px rgba(0,0,0,.6)" }}>
        <div className="flex items-center justify-center gap-2 mb-6">
          {ONBOARDING_STEPS.map((_, i) => (
            <div key={i} className="h-1.5 rounded-full transition-all duration-300" style={{ width: i === step ? 28 : 8, background: i <= step ? C.purple : C.border }} />
          ))}
        </div>
        <div className="flex justify-center mb-5">
          <div className="w-16 h-16 rounded-2xl flex items-center justify-center" style={{ background: withAlpha(current.color, "1F"), border: `1px solid ${withAlpha(current.color, "4D")}`, color: current.color }}>
            {current.icon}
          </div>
        </div>
        <div className="text-center mb-6">
          <h2 className="text-xl font-black mb-2" style={{ color: C.text }}>{current.title}</h2>
          <p className="text-sm" style={{ color: C.muted }}>{current.subtitle}</p>
          {step === 0 && (
            <div className="mt-4 px-4 py-3 rounded-xl text-sm" style={{ background: withAlpha(C.purple, "1F"), color: C.text }}>
              Hello, <span className="font-bold" style={{ color: C.purple }}>{user?.full_name?.split(" ")[0] || "there"}</span>!
            </div>
          )}
        </div>
        {step === 1 && (
          <button type="button" onClick={() => { onComplete(); onNavigate("/profile"); }} className="w-full flex items-center gap-4 p-4 rounded-xl text-left mb-5" style={{ background: withAlpha(C.cyan, "1A"), border: `1px solid ${withAlpha(C.cyan, "4D")}` }}>
            <User size={18} style={{ color: C.cyan }} />
            <div className="flex-1">
              <div className="text-sm font-bold" style={{ color: C.text }}>Complete your profile</div>
              <div className="text-xs" style={{ color: C.muted }}>Set your target role and experience</div>
            </div>
            <ArrowRight size={16} style={{ color: C.cyan }} />
          </button>
        )}
        {step === 2 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
            <button type="button" onClick={() => { onComplete(); onNavigate("/resume"); }} className="p-4 rounded-xl text-center" style={{ background: withAlpha(C.green, "1A"), border: `1px solid ${withAlpha(C.green, "4D")}` }}>
              <div className="text-sm font-bold" style={{ color: C.text }}>Upload Resume</div>
            </button>
            <button type="button" onClick={() => { onComplete(); onNavigate("/linkedin"); }} className="p-4 rounded-xl text-center" style={{ background: withAlpha(C.blue, "1A"), border: `1px solid ${withAlpha(C.blue, "4D")}` }}>
              <div className="text-sm font-bold" style={{ color: C.text }}>Analyze LinkedIn</div>
            </button>
          </div>
        )}
        {step === 3 && (
          <button type="button" onClick={() => { onComplete(); onNavigate("/domains"); }} className="w-full flex items-center gap-4 p-4 rounded-xl text-left mb-5" style={{ background: withAlpha(C.amber, "1A"), border: `1px solid ${withAlpha(C.amber, "4D")}` }}>
            <Map size={18} style={{ color: C.amber }} />
            <div className="flex-1">
              <div className="text-sm font-bold" style={{ color: C.text }}>Explore Domain Prep</div>
              <div className="text-xs" style={{ color: C.muted }}>Pick a career track</div>
            </div>
            <ArrowRight size={16} style={{ color: C.amber }} />
          </button>
        )}
        <div className="flex items-center gap-3">
          <button type="button" onClick={onComplete} className="flex-1 py-2.5 rounded-xl text-sm font-semibold" style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.muted }}>
            {isLast ? "Start exploring" : "Skip"}
          </button>
          <button type="button" onClick={() => (isLast ? onComplete() : setStep((s) => s + 1))} className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2" style={{ background: C.grad }}>
            {isLast ? <><Check size={14} /> Done</> : <>Next <ArrowRight size={14} /></>}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [col, setCol] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [activeReportId, setActiveReportId] = useState<number | undefined>(undefined);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [enrolledSubjects, setEnrolledSubjects] = useState<Set<string>>(new Set());
  const [subjectsList, setSubjectsList] = useState(SUBJECTS);

  useEffect(() => {
    const onUnauthorized = () => navigate("/login", { replace: true });
    window.addEventListener("crackit:unauthorized", onUnauthorized);
    return () => window.removeEventListener("crackit:unauthorized", onUnauthorized);
  }, [navigate]);

  useEffect(() => {
    if (isAuthenticated && user) {
      try {
        const savedEnrolled = localStorage.getItem(`crackit_enrolled_${user.id}`);
        setEnrolledSubjects(savedEnrolled ? new Set(JSON.parse(savedEnrolled)) : new Set());
      } catch {
        setEnrolledSubjects(new Set());
      }

      try {
        const savedSubjects = localStorage.getItem(`crackit_subjects_${user.id}`);
        if (savedSubjects) {
          const parsed = JSON.parse(savedSubjects) as Array<{ id: string; progress?: number; done?: number; streak?: number }>;
          setSubjectsList(
            SUBJECTS.map((baseSub) => {
              const savedSub = parsed.find((s) => s.id === baseSub.id);
              return savedSub
                ? { ...baseSub, progress: savedSub.progress ?? baseSub.progress, done: savedSub.done ?? baseSub.done, streak: savedSub.streak ?? baseSub.streak }
                : baseSub;
            }),
          );
        } else {
          setSubjectsList(SUBJECTS);
        }
      } catch {
        setSubjectsList(SUBJECTS);
      }
    }
  }, [isAuthenticated, user]);

  useEffect(() => {
    if (isAuthenticated && user) {
      localStorage.setItem(`crackit_enrolled_${user.id}`, JSON.stringify(Array.from(enrolledSubjects)));
    }
  }, [enrolledSubjects, isAuthenticated, user]);

  useEffect(() => {
    if (isAuthenticated && user) {
      localStorage.setItem(`crackit_subjects_${user.id}`, JSON.stringify(subjectsList));
    }
  }, [subjectsList, isAuthenticated, user]);

  useEffect(() => {
    if (isAuthenticated && user) {
      const key = `crackit_onboarded_${user.id}`;
      const alreadyOnboarded = sessionStorage.getItem(key);
      const isNewUser = !user.streak_count && !user.target_job_role;
      if (!alreadyOnboarded && isNewUser) {
        setShowOnboarding(true);
      }
    }
  }, [isAuthenticated, user]);

  const handleOnboardingComplete = () => {
    if (user) {
      sessionStorage.setItem(`crackit_onboarded_${user.id}`, "1");
    }
    setShowOnboarding(false);
  };

  const handleNav = (path: string) => {
    if (!path.startsWith("/reports")) setActiveReportId(undefined);
    navigate(path.startsWith("/") ? path : `/${path}`);
  };

  const appShell = (content: ReactNode) => (
    <ProtectedRoute>
      <div
        className="flex h-screen overflow-hidden overflow-x-hidden"
        style={{ background: C.bg, fontFamily: "'Inter',sans-serif", color: C.text }}
      >
        <Sidebar
          col={col}
          mobileOpen={mobileDrawerOpen}
          activePath={location.pathname}
          onNav={handleNav}
          onToggleCollapse={() => setCol(!col)}
          onCloseMobile={() => setMobileDrawerOpen(false)}
        />
        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
          <Topbar onToggleMobileDrawer={() => setMobileDrawerOpen((v) => !v)} onNav={handleNav} />
          <main key={location.pathname} className="flex flex-1 min-w-0 overflow-hidden crackit-page-enter">
            <Suspense fallback={<PageLoader />}>{content}</Suspense>
          </main>
          <Footer />
        </div>
        {showOnboarding && (
          <OnboardingModal
            onComplete={handleOnboardingComplete}
            onNavigate={(p) => {
              handleOnboardingComplete();
              handleNav(p);
            }}
          />
        )}
      </div>
    </ProtectedRoute>
  );

  return (
    <>
      <Toaster richColors position="top-right" />
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <LoginPage routeMode="login" onGoSignup={() => navigate("/register")} onGoHome={() => navigate("/")} onSuccess={() => navigate("/dashboard", { replace: true })} onModeChange={(m) => navigate(m === "forgot" ? "/forgot-password" : m === "reset" ? "/reset-password" : "/login")} />} />
          <Route path="/register" element={isAuthenticated ? <Navigate to="/dashboard" replace /> : <SignupPage onGoLogin={() => navigate("/login")} onGoHome={() => navigate("/")} onSuccess={() => navigate("/dashboard", { replace: true })} />} />
          <Route path="/signup" element={<Navigate to="/register" replace />} />
          <Route path="/forgot-password" element={<LoginPage routeMode="forgot" onGoSignup={() => navigate("/register")} onGoHome={() => navigate("/")} onSuccess={() => navigate("/dashboard", { replace: true })} onModeChange={(m) => navigate(m === "login" ? "/login" : m === "reset" ? "/reset-password" : "/forgot-password")} />} />
          <Route path="/reset-password" element={<LoginPage routeMode="reset" onGoSignup={() => navigate("/register")} onGoHome={() => navigate("/")} onSuccess={() => navigate("/dashboard", { replace: true })} onModeChange={(m) => navigate(m === "login" ? "/login" : m === "forgot" ? "/forgot-password" : "/reset-password")} />} />
          <Route path="/privacy" element={<InfoPage topic="privacy" />} />
          <Route path="/terms" element={<InfoPage topic="terms" />} />
          <Route path="/help" element={<InfoPage topic="help" />} />

          <Route path="/dashboard" element={appShell(<ProgressDashboardPage enrolled={enrolledSubjects} onNavigate={handleNav} subjectsList={subjectsList} />)} />
          <Route path="/resume" element={appShell(<RequireVerified><ResumeAnalyzerPage /></RequireVerified>)} />
          <Route path="/linkedin" element={appShell(<RequireVerified><LinkedInAnalyzerPage /></RequireVerified>)} />
          <Route path="/project" element={appShell(<RequireVerified><ProjectAnalyzerPage /></RequireVerified>)} />
          <Route path="/projects" element={<Navigate to="/project" replace />} />
          <Route path="/subjects" element={appShell(<RequireVerified><SubjectPrepPage enrolled={enrolledSubjects} setEnrolled={setEnrolledSubjects} subjectsList={subjectsList} setSubjectsList={setSubjectsList} /></RequireVerified>)} />
          <Route path="/domains" element={appShell(<RequireVerified><DomainPrepPage /></RequireVerified>)} />
          <Route path="/interview" element={appShell(<RequireVerified><MockInterviewPage onFinish={(reportId) => { setActiveReportId(reportId); navigate(reportId ? `/reports/${reportId}` : "/reports"); }} /></RequireVerified>)} />
          <Route path="/reports" element={appShell(<RequireVerified><ReportsRouteWrapper fallbackReportId={activeReportId} onRetake={() => navigate("/interview")} /></RequireVerified>)} />
          <Route path="/reports/:id" element={appShell(<RequireVerified><ReportsRouteWrapper fallbackReportId={activeReportId} onRetake={() => navigate("/interview")} /></RequireVerified>)} />
          <Route path="/roadmap" element={appShell(<RequireVerified><RoadmapPage /></RequireVerified>)} />
          <Route path="/profile" element={appShell(<ProfilePage />)} />
          <Route path="/settings" element={appShell(<SettingsPage />)} />
          <Route path="/notifications" element={appShell(<NotificationsPage />)} />
          <Route path="/admin" element={appShell(<RequireAdmin><AdminConsolePage /></RequireAdmin>)} />
          <Route path="*" element={appShell(<NotFoundPage onHome={() => navigate("/dashboard")} />)} />
        </Routes>
      </Suspense>
    </>
  );
}
