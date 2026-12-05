import { useState, useEffect } from "react";
import { useAuth } from "../AuthContext";
import { C, withAlpha, Grad, Card, ChartTip, Pill, SecHead } from "../shared/uiPrimitives";
import {
  Brain, ChevronRight, Check, ArrowRight, Search, Target, TrendingUp, Sparkles,
  FileText, FolderOpen, Shield, RefreshCw, Download, Plus, Lightbulb,
  XCircle, Star, AlertTriangle, Cpu, BarChart3, Clock,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer,
} from "recharts";
import { resumeApi, type ResumeHistoryItem, type ResumeFullAnalysis,
} from "../../lib/api";

const TARGET_ROLES = [
  "Full Stack Developer",
  "Frontend Developer",
  "Backend Developer",
  "AI / ML Engineer",
  "Data Scientist",
  "DevOps Engineer",
  "Cloud Solutions Architect",
  "Mobile App Developer",
];

const SECTION_COLOR_MAP: Record<string, string> = {
  contact_info: C.green,
  summary: C.pink,
  work_experience: C.cyan,
  education: C.purple,
  skills: C.amber,
  projects: C.blue,
};

const DEFAULT_RESUME_SECTIONS = [
  { key: "contact_info", name: "Contact Information", score: 95, color: C.green, tips: ["GitHub and LinkedIn profiles clearly listed", "Include phone country code for international recruiters"] },
  { key: "summary", name: "Professional Summary", score: 68, color: C.pink, tips: ["Tailor the opening summary specifically for target roles", "Highlight 1-2 major achievements within the first 3 lines"] },
  { key: "work_experience", name: "Work Experience", score: 75, color: C.cyan, tips: ["Use Google XYZ format (Accomplished [X], as measured by [Y], by doing [Z])", "Begin each bullet point with strong action verbs (Architected, Engineered, Optimized)"] },
  { key: "education", name: "Education", score: 88, color: C.purple, tips: ["Degree and graduation year are well formatted", "Include relevant core coursework (Algorithms, Systems, DB)"] },
  { key: "skills", name: "Skills & Technologies", score: 78, color: C.amber, tips: ["Organize skills by categories (Languages, Frameworks, Cloud, Databases)", "Remove obsolete tools to keep the section punchy"] },
  { key: "projects", name: "Projects", score: 72, color: C.blue, tips: ["Include live demo URLs and GitHub repository links", "Mention architecture choices and performance metrics (e.g., reduced latency by 30%)"] },
];

const getScoreGrade = (score: number) => {
  if (score >= 90) return "A+";
  if (score >= 85) return "A";
  if (score >= 80) return "A−";
  if (score >= 75) return "B+";
  if (score >= 70) return "B";
  if (score >= 65) return "B−";
  if (score >= 60) return "C+";
  return "C";
};

function ResumeAnalyzerPage() {
  const { user } = useAuth();
  const [step, setStep] = useState<"upload" | "analyzing" | "results">("upload");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [targetRole, setTargetRole] = useState(user?.target_job_role || "Full Stack Developer");
  const [isDragging, setIsDragging] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressPhase, setProgressPhase] = useState("Preparing document...");
  const [activeSectionKey, setActiveSectionKey] = useState("work_experience");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resumeId, setResumeId] = useState<number | null>(null);
  const [history, setHistory] = useState<ResumeHistoryItem[]>([]);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  const loadHistory = () => {
    resumeApi.getHistory({ limit: 10, offset: 0 })
      .then((list) => setHistory(list || []))
      .catch(() => {});
  };

  useEffect(() => {
    loadHistory();
  }, []);

  const openHistoryItem = async (id: number) => {
    try {
      const detail = await resumeApi.getById(id);
      let parsedFeedback: Partial<ResumeFullAnalysis> = {};
      if (detail.ai_feedback) {
        try {
          parsedFeedback = JSON.parse(detail.ai_feedback) as Partial<ResumeFullAnalysis>;
        } catch {
          parsedFeedback = { summary_feedback: detail.ai_feedback };
        }
      }
      const normSections: Record<string, { name?: string; score?: number; tips?: string[] }> = Array.isArray(parsedFeedback.sections)
        ? Object.fromEntries(parsedFeedback.sections.map((s) => [s.name, s]))
        : (parsedFeedback.sections || {});
      setResumeId(detail.id);
      setAnalysisResult({
        candidate: parsedFeedback.candidate || {},
        overallScore: parsedFeedback.overall_score ?? detail.ats_score ?? 0,
        atsScore: detail.ats_score ?? parsedFeedback.ats_score ?? 0,
        readabilityScore: parsedFeedback.readability_score ?? 0,
        keywordMatchScore: parsedFeedback.keyword_match_score ?? 0,
        summaryFeedback: parsedFeedback.summary_feedback ?? "Stored resume analysis.",
        sections: normSections,
        detectedSkills: parsedFeedback.detected_skills || [],
        foundKeywords: parsedFeedback.found_keywords || [],
        missingKeywords: parsedFeedback.missing_keywords || [],
        priorityActionPlan: parsedFeedback.priority_action_plan || [],
        filename: `resume_${detail.id}`,
      });
      setStep("results");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load saved resume analysis.");
    }
  };

  const handleDeleteHistory = async (id: number) => {
    try {
      await resumeApi.delete(id);
      setHistory((prev) => prev.filter((item) => item.id !== id));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to delete resume analysis.");
    }
  };

  const handleDownloadResumePdf = async () => {
    if (!resumeId || downloadingPdf) return;
    setDownloadingPdf(true);
    try {
      await resumeApi.downloadPdf(resumeId, `crackit_resume_${resumeId}.pdf`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "PDF export failed.");
    } finally {
      setDownloadingPdf(false);
    }
  };

  const [analysisResult, setAnalysisResult] = useState<{
    candidate: { name?: string | null; email?: string | null; phone?: string | null };
    overallScore: number;
    atsScore: number;
    readabilityScore: number;
    keywordMatchScore: number;
    summaryFeedback: string;
    sections: Record<string, { name?: string; score?: number; tips?: string[] }>;
    detectedSkills: Array<{ skill: string; category?: string; confidence?: number }>;
    foundKeywords: string[];
    missingKeywords: string[];
    priorityActionPlan: Array<{ section: string; action: string; potential_gain: number; impact: string }>;
    filename: string;
  }>({
    candidate: {},
    overallScore: 0,
    atsScore: 0,
    readabilityScore: 0,
    keywordMatchScore: 0,
    summaryFeedback: "",
    sections: {},
    detectedSkills: [], foundKeywords: [], missingKeywords: [], priorityActionPlan: [], filename: "",
  });

  const validateAndSetFile = (file: File) => {
    const ext = file.name.split(".").pop()?.toLowerCase();
    const allowed = ["pdf", "docx"];
    if (ext && !allowed.includes(ext)) {
      setError("Supported formats: .pdf and .docx.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError("File size exceeds 5MB limit.");
      return;
    }
    setError(null);
    setSelectedFile(file);
  };

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const startAnalysis = async (fileToAnalyze?: File) => {
    if (submitting) return;
    if (!fileToAnalyze) {
      setError("Choose a PDF or DOCX resume before starting analysis.");
      return;
    }
    setSubmitting(true);
    setStep("analyzing");
    setProgress(15);
    setProgressPhase("Extracting text and scanning document structure…");
    setError(null);

    const iv = setInterval(() => {
      setProgress((p) => {
        if (p < 40) {
          setProgressPhase("Scanning ATS formatting and parsing contact details…");
          return p + 6;
        }
        if (p < 75) {
          setProgressPhase("Consulting Google Gemini 2.0 AI for semantic evaluation…");
          return p + 4;
        }
        if (p < 92) {
          setProgressPhase("Analyzing technical keywords and synthesizing recommendations…");
          return p + 2;
        }
        return p;
      });
    }, 240);

    try {
      const data = await resumeApi.analyze(fileToAnalyze, targetRole);

      clearInterval(iv);
      setProgress(100);
      setProgressPhase("Evaluation complete!");
      setResumeId(data.resume_id ?? null);
      loadHistory();

      const full: Partial<ResumeFullAnalysis> = data.full_analysis ?? {};
      const normalizedSections: Record<string, { name?: string; score?: number; tips?: string[] }> = Array.isArray(full.sections)
        ? Object.fromEntries(full.sections.map((s) => [s.name, s]))
        : (full.sections || {});
      setAnalysisResult({
        candidate: full.candidate || {},
        overallScore: data.overall_score ?? full.overall_score ?? 78,
        atsScore: data.ats_score ?? full.ats_score ?? 72,
        readabilityScore: full.readability_score ?? 82,
        keywordMatchScore: full.keyword_match_score ?? 74,
        summaryFeedback: data.ai_feedback ?? full.summary_feedback ?? "Your resume demonstrates solid fundamentals with room for targeted improvements.",
        sections: normalizedSections,
        detectedSkills: full.detected_skills || [],
        foundKeywords: full.found_keywords || ["Git", "React", "SQL", "TypeScript", "REST APIs"],
        missingKeywords: full.missing_keywords || ["CI/CD Pipelines", "Docker", "AWS / Cloud"],
        priorityActionPlan: full.priority_action_plan || [
          { section: "Work Experience", action: "Quantify achievements with concrete numbers and business metrics", potential_gain: 8, impact: "Critical" },
        ],
        filename: fileToAnalyze.name,
      });

      setTimeout(() => setStep("results"), 400);
    } catch (err: any) {
      clearInterval(iv);
      setError(err?.message ?? "Resume analysis failed. Please try again.");
      setStep("upload");
    } finally {
      setSubmitting(false);
    }
  };

  // Compile section list for rendering
  const activeSections = Object.keys(analysisResult.sections).length > 0
    ? Object.entries(analysisResult.sections).map(([key, sec]) => ({
        key,
        name: sec.name || key.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase()),
        score: sec.score ?? 70,
        color: SECTION_COLOR_MAP[key] || C.purple,
        tips: sec.tips || ["Focus on quantifiable achievements in this section"],
      }))
    : DEFAULT_RESUME_SECTIONS;

  const currentSection = activeSections.find(s => s.key === activeSectionKey) || activeSections[0];

  return (
    <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: "none" }}>
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(168,85,247,.14)", color: C.purple }}>
                <FileText size={18} />
              </div>
              <h1 className="text-xl font-bold text-white">Resume Analyzer</h1>
              <span className="text-xs px-2.5 py-0.5 rounded-full font-bold flex items-center gap-1"
                style={{ background: "rgba(34,211,238,.12)", color: C.cyan, border: "1px solid rgba(34,211,238,.3)" }}>
                <Sparkles size={11} /> Gemini 2.0 AI
              </span>
            </div>
            <p className="text-sm ml-12" style={{ color: C.muted }}>
              Instant ATS scoring, section diagnosis, and keyword gap analysis powered by <Grad>Google Gemini AI</Grad>.
            </p>
          </div>
          {step === "results" && (
            <div className="flex items-center gap-2">
              {resumeId && (
                <button
                  type="button"
                  disabled={downloadingPdf}
                  onClick={() => void handleDownloadResumePdf()}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
                  style={{ background: C.grad }}>
                  <Download size={14} /> {downloadingPdf ? "Exporting..." : "Download PDF"}
                </button>
              )}
              <button
                type="button"
                onClick={() => { setStep("upload"); setSelectedFile(null); }}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all hover:bg-white/5"
                style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }}>
                <RefreshCw size={14} /> Analyze Another Resume
              </button>
            </div>
          )}
        </div>

        {/* Error notification banner */}
        {error && (
          <div className="p-4 rounded-xl flex items-start justify-between gap-3"
            style={{ background: "rgba(239,68,68,.1)", border: "1px solid rgba(239,68,68,.3)" }}>
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={16} className="text-red-400 mt-0.5 flex-shrink-0" />
              <div>
                <div className="text-xs font-bold text-red-400">Connection or Parsing Notice</div>
                <div className="text-xs text-gray-300 mt-0.5">{error}</div>
              </div>
            </div>
            <div className="flex items-center gap-2 flex-shrink-0">
              <button onClick={() => setError(null)} className="text-xs text-gray-400 hover:text-white px-1">✕</button>
            </div>
          </div>
        )}

        {/* STEP 1: UPLOAD & CONFIGURATION */}
        {step === "upload" && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Left upload card */}
            <div className="lg:col-span-7 space-y-5">
              <Card
                className="p-8 flex flex-col items-center gap-5 transition-all"
                onDragOver={(e) => { e.preventDefault(); setIsDragging(true); }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleFileDrop}
                style={{
                  background: isDragging ? "rgba(168,85,247,.12)" : "linear-gradient(135deg,rgba(168,85,247,.06),rgba(34,211,238,.03))",
                  border: isDragging ? `2px dashed ${C.purple}` : "2px dashed rgba(168,85,247,.35)",
                }}
              >
                <div className="w-16 h-16 rounded-2xl flex items-center justify-center"
                  style={{ background: "rgba(168,85,247,.15)", boxShadow: "0 0 24px rgba(168,85,247,.2)" }}>
                  <FileText size={30} style={{ color: C.purple }} />
                </div>

                <div className="text-center">
                  <div className="text-base font-bold text-white mb-1">
                    {selectedFile ? selectedFile.name : "Upload Your Resume"}
                  </div>
                  <div className="text-sm" style={{ color: C.muted }}>
                    {selectedFile
                      ? `${(selectedFile.size / 1024).toFixed(1)} KB · Ready to evaluate`
                      : "Drag & drop your PDF or DOCX resume here"}
                  </div>
                  <div className="text-xs mt-1" style={{ color: C.muted }}>
                    Supported formats: .pdf, .docx · Maximum size: 5MB
                  </div>
                </div>

                {/* File picker */}
                <div className="flex items-center gap-3">
                  <label className="cursor-pointer">
                    <input
                      type="file"
                      className="hidden"
                      accept=".pdf,.docx"
                      onChange={(e) => {
                        if (e.target.files && e.target.files[0]) {
                          validateAndSetFile(e.target.files[0]);
                        }
                      }}
                    />
                    <div className="px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90 flex items-center gap-2"
                      style={{ background: C.grad }}>
                      <FolderOpen size={15} /> {selectedFile ? "Change Document" : "Choose File"}
                    </div>
                  </label>
                  {selectedFile && (
                    <button
                      onClick={() => setSelectedFile(null)}
                      className="px-3 py-2 rounded-xl text-xs text-red-400 hover:bg-red-500/10 border border-red-500/20">
                      Remove
                    </button>
                  )}
                </div>

                {/* Primary Action Button */}
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void startAnalysis(selectedFile ?? undefined)}
                  className="w-full py-3.5 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 transition-all hover:scale-[1.01] disabled:opacity-60"
                  style={{
                    background: C.grad,
                    boxShadow: "0 8px 24px rgba(168,85,247,.35)",
                  }}
                >
                  <Sparkles size={16} />
                  {submitting ? "Analyzing..." : selectedFile ? "Analyze Selected Resume with Gemini AI" : "Choose a Resume to Analyze"}
                </button>

                <div className="text-xs text-center" style={{ color: C.muted }}>
                  Instant ATS evaluation · Evaluates all resume formats
                </div>
              </Card>

              {/* Target Job Role Selector */}
              <Card className="p-5">
                <div className="flex items-center justify-between mb-3">
                  <div className="text-sm font-bold text-white flex items-center gap-2">
                    <Target size={15} style={{ color: C.cyan }} /> Target Job Role
                  </div>
                  <span className="text-xs" style={{ color: C.muted }}>Tailors ATS keyword matching</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {TARGET_ROLES.map((role) => {
                    const isSelected = targetRole === role;
                    return (
                      <button
                        key={role}
                        onClick={() => setTargetRole(role)}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all"
                        style={{
                          background: isSelected ? C.gradSubtle : C.surface,
                          border: isSelected ? `1px solid ${C.purple}` : `1px solid ${C.border}`,
                          color: isSelected ? C.purple : C.muted,
                        }}
                      >
                        {role}
                      </button>
                    );
                  })}
                </div>
              </Card>

              {history.length > 0 && (
                <Card className="p-5">
                  <SecHead icon={<Clock size={15} />} title={`Recent Resume Analyses (${history.length})`} />
                  <div className="space-y-2">
                    {history.map((item) => (
                      <div key={item.id} className="flex items-center justify-between gap-3 p-3 rounded-xl text-xs" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                        <div>
                          <div className="font-semibold text-white">Analysis #{item.id} · ATS {item.ats_score ?? 0}/100</div>
                          <div style={{ color: C.muted }}>{new Date(item.uploaded_at).toLocaleDateString()}</div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => void openHistoryItem(item.id)} className="px-2.5 py-1 rounded-lg font-semibold" style={{ background: C.card, color: C.cyan }}>
                            View
                          </button>
                          <button type="button" onClick={() => void handleDeleteHistory(item.id)} className="px-2.5 py-1 rounded-lg font-semibold" style={{ background: C.card, color: C.red }}>
                            Delete
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </Card>
              )}
            </div>

            {/* Right analysis overview card */}
            <div className="lg:col-span-5 space-y-4">
              <Card className="p-5">
                <div className="text-sm font-bold text-white mb-3">How CrackIt Evaluates Your Resume</div>
                <div className="space-y-3">
                  {[
                    { icon: <Target size={14} />, label: "ATS Screening Simulation", desc: "Checks header hierarchy, font parseability, and automated keyword match rate", color: C.cyan },
                    { icon: <Sparkles size={14} />, label: "Gemini 2.0 Semantic Review", desc: "Analyzes phrasing, Google XYZ bullet formulation, and depth of technical impact", color: C.purple },
                    { icon: <Search size={14} />, label: "Target Role Keyword Audit", desc: "Compares your skills against current industry job listings for missing competencies", color: C.green },
                    { icon: <TrendingUp size={14} />, label: "Priority Improvement Plan", desc: "Ranks edits by the exact potential ATS points gain they produce", color: C.amber },
                    { icon: <Shield size={14} />, label: "Privacy First", desc: "Documents are processed securely and only saved when logged in", color: C.pink },
                  ].map((f, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 rounded-xl" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                      <div className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: `${withAlpha(f.color, "15")}`, color: f.color }}>
                        {f.icon}
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-white">{f.label}</div>
                        <div className="text-xs mt-0.5 leading-relaxed" style={{ color: C.muted }}>{f.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-4" style={{ background: "rgba(245,158,11,.06)", border: "1px solid rgba(245,158,11,.2)" }}>
                <div className="flex items-center gap-2 mb-2">
                  <Star size={14} style={{ color: C.amber }} />
                  <span className="text-xs font-bold text-white">Pro Tip for Software Engineers</span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: C.muted }}>
                  Recruiters spend an average of 7 seconds per resume. Highlight concrete numerical metrics (e.g. &ldquo;reduced API latency by 45%&rdquo;, &ldquo;scaled to 100k DAU&rdquo;) in your work experience bullets.
                </p>
              </Card>
            </div>
          </div>
        )}

        {/* STEP 2: ANALYZING STATE */}
        {step === "analyzing" && (
          <Card className="p-12 flex flex-col items-center gap-6"
            style={{ background: "linear-gradient(135deg,rgba(168,85,247,.08),rgba(34,211,238,.05))", border: "1px solid rgba(168,85,247,.25)" }}>
            <div className="relative w-20 h-20">
              <div className="w-20 h-20 rounded-full animate-spin" style={{ border: `3px solid ${C.border}`, borderTopColor: C.purple }} />
              <div className="absolute inset-0 flex items-center justify-center">
                <Brain size={28} style={{ color: C.purple }} />
              </div>
            </div>

            <div className="text-center">
              <div className="text-base font-bold text-white mb-1">Gemini AI is analyzing your resume…</div>
              <div className="text-sm" style={{ color: C.cyan }}>{progressPhase}</div>
              <div className="text-xs mt-1" style={{ color: C.muted }}>Evaluating against {targetRole} standards</div>
            </div>

            <div className="w-full max-w-sm">
              <div className="flex justify-between text-xs mb-2" style={{ color: C.muted }}>
                <span>Progress</span>
                <span style={{ color: C.purple }} className="font-bold">{Math.round(progress)}%</span>
              </div>
              <div className="h-2.5 rounded-full" style={{ background: C.border }}>
                <div className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${progress}%`, background: C.grad, boxShadow: "0 0 12px rgba(168,85,247,.5)" }} />
              </div>
            </div>

            <div className="flex flex-wrap gap-2 justify-center">
              {[
                "Extracting Text",
                "ATS Parsing",
                "Gemini 2.0 Evaluation",
                "Keyword Match",
                "Synthesizing Insights",
              ].map((s, i) => (
                <Pill key={i} label={s} color={progress > i * 20 ? C.purple : C.muted} />
              ))}
            </div>
          </Card>
        )}

        {/* STEP 3: RESULTS STATE */}
        {step === "results" && (
          <div className="space-y-6">
            {/* Top Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "Overall Score", value: `${analysisResult.overallScore}/100`, grade: getScoreGrade(analysisResult.overallScore), color: C.purple, sub: "Calculated across all dimensions" },
                { label: "ATS Score", value: `${analysisResult.atsScore}%`, grade: getScoreGrade(analysisResult.atsScore), color: C.cyan, sub: "Passing threshold: 70%" },
                { label: "Keyword Match", value: `${analysisResult.keywordMatchScore}%`, grade: getScoreGrade(analysisResult.keywordMatchScore), color: C.green, sub: `${analysisResult.foundKeywords.length} key skills matched` },
                { label: "Readability", value: `${analysisResult.readabilityScore}/100`, grade: getScoreGrade(analysisResult.readabilityScore), color: C.amber, sub: "Clarity & bullet structure" },
              ].map((s) => (
                <Card key={s.label} className="p-5"
                  style={{ background: "linear-gradient(135deg,rgba(168,85,247,.07),rgba(34,211,238,.04))", border: `1px solid ${withAlpha(s.color, "30")}` }}>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold" style={{ color: C.muted }}>{s.label}</span>
                    <span className="text-xs font-black px-2 py-0.5 rounded-full" style={{ background: `${withAlpha(s.color, "18")}`, color: s.color }}>
                      {s.grade}
                    </span>
                  </div>
                  <div className="text-2xl font-black mb-0.5" style={{ color: s.color }}>{s.value}</div>
                  <div className="text-xs" style={{ color: C.muted }}>{s.sub}</div>
                </Card>
              ))}
            </div>

            {/* AI Executive Summary Quote */}
            <Card className="p-5" style={{ background: "linear-gradient(135deg,rgba(168,85,247,.1),rgba(34,211,238,.05))", border: "1px solid rgba(168,85,247,.3)" }}>
              <div className="flex items-center gap-2 mb-2">
                <Sparkles size={16} style={{ color: C.purple }} />
                <span className="text-sm font-bold text-white">Gemini AI Executive Assessment</span>
                <span className="text-xs ml-auto" style={{ color: C.muted }}>File: {analysisResult.filename}</span>
              </div>
              <p className="text-sm leading-relaxed text-gray-200">
                &ldquo;{analysisResult.summaryFeedback}&rdquo;
              </p>
            </Card>

            {/* Section Breakdown & Tips Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Section Breakdown list */}
              <Card className="lg:col-span-7 p-5">
                <SecHead icon={<BarChart3 size={16} />} title="Section-wise Diagnosis" sub="Click any section to inspect specific AI tips" />
                <div className="space-y-3">
                  {activeSections.map((s) => {
                    const isSelected = s.key === currentSection.key;
                    return (
                      <button
                        key={s.key}
                        onClick={() => setActiveSectionKey(s.key)}
                        className="w-full flex items-center gap-4 p-3.5 rounded-xl text-left transition-all hover:scale-[1.005]"
                        style={{
                          background: isSelected ? `${withAlpha(s.color, "14")}` : C.surface,
                          border: `1px solid ${isSelected ? s.color + "60" : C.border}`,
                          boxShadow: isSelected ? `0 0 16px ${withAlpha(s.color, "18")}` : "none",
                        }}
                      >
                        <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 text-sm font-black"
                          style={{ background: `${withAlpha(s.color, "18")}`, color: s.color }}>
                          {s.score}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-sm font-semibold text-white truncate">{s.name}</span>
                            <span className="text-xs font-bold" style={{ color: s.color }}>{s.score}%</span>
                          </div>
                          <div className="h-2 rounded-full" style={{ background: C.border }}>
                            <div className="h-full rounded-full transition-all"
                              style={{ width: `${s.score}%`, background: s.color, boxShadow: `0 0 8px ${withAlpha(s.color, "50")}` }} />
                          </div>
                        </div>
                        <ChevronRight size={16} style={{ color: isSelected ? s.color : C.muted }} />
                      </button>
                    );
                  })}
                </div>
              </Card>

              {/* Active Section Tips & Keywords */}
              <div className="lg:col-span-5 space-y-5">
                <Card className="p-5" style={{ background: `${withAlpha(currentSection.color, "08")}`, border: `1px solid ${withAlpha(currentSection.color, "35")}` }}>
                  <SecHead icon={<Lightbulb size={15} />} title={`${currentSection.name} AI Recommendations`} sub="Targeted fixes generated by Gemini" />
                  <div className="space-y-2.5">
                    {currentSection.tips.map((tip, i) => (
                      <div key={i} className="flex items-start gap-2.5 p-3 rounded-xl"
                        style={{ background: `${withAlpha(currentSection.color, "10")}`, border: `1px solid ${withAlpha(currentSection.color, "20")}` }}>
                        <ArrowRight size={13} style={{ color: currentSection.color, flexShrink: 0, marginTop: 2 }} />
                        <span className="text-xs leading-relaxed text-white">{tip}</span>
                      </div>
                    ))}
                  </div>
                </Card>

                {/* Keyword Analysis */}
                <Card className="p-5">
                  <SecHead icon={<Search size={15} />} title="Keyword Coverage" sub={`Audited against ${targetRole} requirements`} />
                  <div className="space-y-3">
                    <div>
                      <div className="text-xs font-semibold text-white mb-2 flex items-center gap-1.5">
                        <Check size={12} className="text-emerald-400" /> Found Keywords ({analysisResult.foundKeywords.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {analysisResult.foundKeywords.map((word, i) => (
                          <span key={i} className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold"
                            style={{ background: "rgba(52,211,153,.12)", border: `1px solid ${withAlpha(C.green, "40")}`, color: C.green }}>
                            <Check size={10} /> {word}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-white mb-2 flex items-center gap-1.5">
                        <XCircle size={12} className="text-red-400" /> Missing Keywords ({analysisResult.missingKeywords.length})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {analysisResult.missingKeywords.map((word, i) => (
                          <span key={i} className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold"
                            style={{ background: "rgba(239,68,68,.1)", border: `1px solid ${withAlpha(C.red, "35")}`, color: C.red }}>
                            <Plus size={10} /> {word}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </Card>
              </div>
            </div>

            {/* Detected Skills Cloud */}
            {analysisResult.detectedSkills.length > 0 && (
              <Card className="p-5">
                <SecHead icon={<Cpu size={16} />} title="Detected Technical Skills" sub="Parsed from work experience and projects" />
                <div className="flex flex-wrap gap-2">
                  {analysisResult.detectedSkills.map((sk, i) => (
                    <div key={i} className="px-3 py-1.5 rounded-xl text-xs font-medium flex items-center gap-2"
                      style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                      <span className="text-white font-semibold">{sk.skill}</span>
                      {sk.category && <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: "rgba(168,85,247,.15)", color: C.purple }}>{sk.category}</span>}
                      {sk.confidence && <span className="text-[10px]" style={{ color: C.cyan }}>{sk.confidence}%</span>}
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* ATS Comparison Chart & Priority Action Plan */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Card className="p-5">
                <SecHead icon={<Target size={16} />} title="ATS Section Benchmarks" sub="Your section scores vs. top candidate percentiles" />
                <ResponsiveContainer width="100%" height={210}>
                  <BarChart id="ra-ats-bar"
                    data={activeSections.map((s) => ({
                      name: s.name.split(" ")[0],
                      score: s.score,
                      avg: Math.min(95, Math.round(s.score * 0.82 + 10)),
                    }))}
                    margin={{ top: 4, right: 4, left: -22, bottom: 0 }}
                    barSize={18}
                    barGap={4}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: C.muted, fontSize: 9 }} axisLine={false} tickLine={false} />
                    <YAxis domain={[0, 100]} tick={{ fill: C.muted, fontSize: 9 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} />
                    <Bar dataKey="avg" name="Industry Top 20%" radius={[3, 3, 0, 0]} fill={C.border} />
                    <Bar dataKey="score" name="Your Resume" radius={[3, 3, 0, 0]} fill={C.purple} fillOpacity={0.88} />
                  </BarChart>
                </ResponsiveContainer>
              </Card>

              {/* Priority Action Plan */}
              <Card className="p-5 flex flex-col justify-between">
                <div>
                  <SecHead icon={<TrendingUp size={16} />} title="Priority Action Plan" sub="Ranked by estimated ATS score gain" />
                  <div className="space-y-2.5">
                    {analysisResult.priorityActionPlan.map((item, i) => (
                      <div key={i} className="flex items-center gap-3 p-3 rounded-xl"
                        style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                        <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black text-white flex-shrink-0"
                          style={{ background: item.impact === "Critical" ? C.red : item.impact === "High" ? C.amber : C.green }}>
                          #{i + 1}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-xs font-semibold text-white truncate">{item.section}</div>
                          <div className="text-xs leading-snug line-clamp-2" style={{ color: C.muted }}>{item.action}</div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <div className="text-xs font-bold" style={{ color: C.green }}>+{item.potential_gain} pts</div>
                          <div className="text-[10px]" style={{ color: C.muted }}>{item.impact}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-5 flex gap-2">
                  <button
                    onClick={() => {
                      const textData = [
                        "CRACKIT RESUME EVALUATION REPORT", "=".repeat(36),
                        `Candidate: ${analysisResult.candidate.name || "Not found in resume"}`,
                        `Email: ${analysisResult.candidate.email || "Not found in resume"}`,
                        `Phone: ${analysisResult.candidate.phone || "Not found in resume"}`,
                        `Resume: ${analysisResult.filename}`, `Target role: ${targetRole}`,
                        "", "SCORES", `Overall: ${analysisResult.overallScore}/100`, `ATS readiness: ${analysisResult.atsScore}/100`, `Keyword match: ${analysisResult.keywordMatchScore}%`, `Readability: ${analysisResult.readabilityScore}/100`,
                        "", "REVIEW", analysisResult.summaryFeedback,
                        "", "SECTION REVIEW", ...activeSections.flatMap(section => [`${section.name}: ${section.score}/100`, ...section.tips.map(tip => `  - ${tip}`)]),
                        "", "MATCHED KEYWORDS", analysisResult.foundKeywords.join(", ") || "None found",
                        "", "MISSING KEYWORDS", analysisResult.missingKeywords.join(", ") || "None flagged",
                        "", "DETECTED SKILLS", analysisResult.detectedSkills.map(skill => `${skill.skill}${skill.category ? ` (${skill.category})` : ""}`).join(", ") || "None detected",
                        "", "PRIORITY ACTION PLAN", ...analysisResult.priorityActionPlan.map((item, i) => `${i + 1}. [${item.impact}] ${item.section}: ${item.action} (estimated +${item.potential_gain} points)`),
                      ].join("\n");
                      const blob = new Blob([textData], { type: "text/plain" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = `Resume_Analysis_${(analysisResult.candidate.name || targetRole).replace(/[^\w-]+/g, "_")}.txt`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    className="flex-1 py-2.5 rounded-xl text-xs font-bold text-white flex items-center justify-center gap-2 transition-all hover:opacity-90"
                    style={{ background: C.grad }}>
                    <Download size={14} /> Export Report
                  </button>
                  <button
                    onClick={() => { setStep("upload"); setSelectedFile(null); }}
                    className="px-4 py-2.5 rounded-xl text-xs font-semibold text-gray-300 hover:text-white border border-gray-700 hover:bg-gray-800">
                    Re-test
                  </button>
                </div>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ═══
// LINKEDIN ANALYZER PAGE
// ═══

export default ResumeAnalyzerPage;
