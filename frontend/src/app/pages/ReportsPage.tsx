import { useState, useEffect } from "react";
import { useParams } from "react-router";
import { toast } from "sonner";
import { C, withAlpha, Grad, Card, Pill, SecHead } from "../shared/uiPrimitives";
import { Check, ArrowRight,
  Mic, Target, Sparkles, BookOpen, Code2, ClipboardList, ChevronLeft, Download, Eye, CheckCircle2, Plus, BarChart2,
  XCircle, AlertTriangle,
  Play, Clock, Calendar, Loader2,
} from "lucide-react";

import { reportsApi,
  type Report, type ReportSummary,
} from "../../lib/api";

function HalfGauge({ value, size, color, label }: { value: number; size: number; color: string; label: string }) {
  const r = (size / 2) - 8;
  const circ = Math.PI * r;
  const fill = (value / 100) * circ;
  return (
    <div className="flex flex-col items-center gap-1">
      <svg width={size} height={size / 2 + 20} viewBox={`0 0 ${size} ${size / 2 + 20}`}>
        <path d={`M 8 ${size / 2} A ${r} ${r} 0 0 1 ${size - 8} ${size / 2}`}
          fill="none" stroke={C.border} strokeWidth={8} strokeLinecap="round" />
        <path d={`M 8 ${size / 2} A ${r} ${r} 0 0 1 ${size - 8} ${size / 2}`}
          fill="none" stroke={color} strokeWidth={8} strokeLinecap="round"
          strokeDasharray={`${fill} ${circ - fill}`}
          style={{ filter: `drop-shadow(0 0 5px ${withAlpha(color, "70")})` }} />
        <text x={size / 2} y={size / 2 - 2} textAnchor="middle" fill={C.text}
          style={{ fontSize: 16, fontWeight: 800, fontFamily: "'Inter',sans-serif" }}>{value}</text>
      </svg>
      <span className="text-xs text-center" style={{ color: C.muted }}>{label}</span>
    </div>
  );
}

function ReportsPage({ onRetake, initialReportId }: { onRetake: () => void; initialReportId?: number }) {
  const [reports, setReports] = useState<ReportSummary[]>([]);
  const [selectedReport, setSelectedReport] = useState<Report | null>(null);
  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);

  // Load list on mount
  useEffect(() => {
    setLoadingList(true);
    reportsApi.list()
      .then(data => { setReports(data); setListError(null); })
      .catch(e => setListError(e.message ?? "Failed to load reports"))
      .finally(() => setLoadingList(false));
  }, []);

  // Auto-open report if we just came from mock interview
  useEffect(() => {
    if (initialReportId) openReport(initialReportId);
  }, [initialReportId]);

  const openReport = (id: number) => {
    setLoadingDetail(true);
    setDetailError(null);
    reportsApi.getById(id)
      .then(r => { setSelectedReport(r); })
      .catch(e => setDetailError(e.message ?? "Failed to load report"))
      .finally(() => setLoadingDetail(false));
  };

  const handleDownloadPdf = async (report: Report | ReportSummary) => {
    setDownloading(true);
    try {
      const role = (report.target_role ?? "interview").replace(/\s+/g, "_").toLowerCase();
      await reportsApi.downloadPdf(report.id, `crackit_report_${report.id}_${role}.pdf`);
      toast.success("PDF report downloaded.");
    } catch (e: unknown) {
      toast.error(`PDF download failed: ${e instanceof Error ? e.message : "Unknown error"}`);
    } finally {
      setDownloading(false);
    }
  };

  const formatDate = (d?: string) => {
    if (!d) return "N/A";
    try {
      return new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    } catch { return d.slice(0, 10); }
  };

  const formatDuration = (s?: number) => {
    if (!s) return "N/A";
    return `${Math.floor(s / 60)}m ${s % 60}s`;
  };

  const gradeColor = (g?: string) => {
    if (!g) return C.muted;
    if (g.startsWith("A")) return C.green;
    if (g.startsWith("B")) return C.cyan;
    if (g.startsWith("C")) return C.amber;
    return C.red;
  };

  const scoreColor = (s?: number) => {
    if (s === undefined || s === null) return C.muted;
    if (s >= 80) return C.green;
    if (s >= 60) return C.amber;
    return C.red;
  };

  // ─── Detail view ───
  if (loadingDetail) {
    return (
      <div className="flex-1 flex items-center justify-center" style={{ background: C.bg }}>
        <div className="flex flex-col items-center gap-4">
          <Loader2 size={36} className="animate-spin" style={{ color: C.purple }} />
          <span className="text-sm font-medium" style={{ color: C.muted }}>Loading report…</span>
        </div>
      </div>
    );
  }

  if (detailError) {
    return (
      <div className="flex-1 flex items-center justify-center" style={{ background: C.bg }}>
        <Card className="p-8 text-center max-w-sm">
          <XCircle size={32} className="mx-auto mb-3" style={{ color: C.red }} />
          <div className="text-sm font-bold text-white mb-2">Could not load report</div>
          <div className="text-xs mb-4" style={{ color: C.muted }}>{detailError}</div>
          <button onClick={() => { setDetailError(null); setSelectedReport(null); }}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-white"
            style={{ background: C.grad }}>← Back to Reports</button>
        </Card>
      </div>
    );
  }

  if (selectedReport) {
    const r = selectedReport;
    const overallScore = Math.round(r.overall_score ?? 0);
    const techScore = Math.round(r.technical_score ?? 0);
    const commScore = Math.round(r.communication_score ?? 0);
    const qp = r.question_performance ?? [];

    return (
      <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: "none" }}>
        <div className="p-6 space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div>
              <button onClick={() => setSelectedReport(null)}
                className="flex items-center gap-2 text-xs mb-3 transition-colors hover:opacity-80"
                style={{ color: C.muted }}>
                <ChevronLeft size={14} /> All Reports
              </button>
              <div className="flex items-center gap-2.5 mb-1">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: "rgba(168,85,247,.14)", color: C.purple }}>
                  <ClipboardList size={18} />
                </div>
                <h1 className="text-xl font-bold text-white">Interview Evaluation Report</h1>
              </div>
              <p className="text-sm ml-12" style={{ color: C.muted }}>
                AI-generated analysis for <Grad>{r.target_role ?? "your interview"}</Grad>
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleDownloadPdf(r)}
                disabled={downloading}
                className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-all hover:opacity-80"
                style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.muted }}>
                {downloading ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />} PDF
              </button>
            </div>
          </div>

          {/* Score Banner */}
          <div className="p-6 rounded-2xl relative overflow-hidden"
            style={{ background: "linear-gradient(135deg,rgba(168,85,247,.15) 0%,rgba(34,211,238,.08) 100%)", border: "1px solid rgba(168,85,247,.35)" }}>
            <div className="absolute top-0 right-0 w-64 h-64 rounded-full opacity-5"
              style={{ background: C.grad, transform: "translate(30%,-30%)" }} />
            <div className="flex items-center gap-8">
              <div className="flex flex-col items-center gap-2 flex-shrink-0">
                <div className="text-7xl font-black" style={{ backgroundImage: C.grad, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>
                  {overallScore}
                </div>
                <div className="text-xs font-medium" style={{ color: C.muted }}>out of 100</div>
              </div>
              <div className="flex-1 grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: "Interview Type", value: r.interview_type ?? "N/A", icon: <Code2 size={14} />, color: C.cyan },
                  { label: "Difficulty", value: r.difficulty ?? "N/A", icon: <Target size={14} />, color: C.amber },
                  { label: "Duration", value: formatDuration(r.duration_seconds), icon: <Clock size={14} />, color: C.purple },
                  { label: "Questions", value: `${qp.length}`, icon: <Check size={14} />, color: C.green },
                ].map(s => (
                  <div key={s.label} className="p-3 rounded-xl"
                    style={{ background: "rgba(31,41,55,.6)", border: `1px solid ${C.border}` }}>
                    <div className="flex items-center gap-1.5 mb-1.5" style={{ color: s.color }}>{s.icon}<span className="text-xs">{s.label}</span></div>
                    <div className="text-sm font-black text-white">{s.value}</div>
                  </div>
                ))}
              </div>
              <div className="hidden lg:flex items-center gap-4 flex-shrink-0">
                <HalfGauge value={overallScore} size={110} color={C.purple} label="Overall" />
                <HalfGauge value={commScore} size={90} color={C.green} label="Comm." />
                <HalfGauge value={techScore} size={90} color={C.cyan} label="Tech." />
              </div>
            </div>
          </div>

          {/* Summary */}
          {r.summary && (
            <Card className="p-5">
              <SecHead icon={<Sparkles size={16} />} title="Interview Summary" sub="AI-generated overall assessment" />
              <p className="text-sm leading-relaxed" style={{ color: C.muted }}>{r.summary}</p>
            </Card>
          )}

          {/* Strengths + Weaknesses */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Card className="p-5">
              <SecHead icon={<CheckCircle2 size={16} />} title="Strengths" sub="Areas where you excelled" />
              <div className="space-y-2.5">
                {(r.strengths ?? []).length === 0
                  ? <div className="text-xs" style={{ color: C.muted }}>No strengths data available.</div>
                  : (r.strengths ?? []).map((item, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 rounded-xl"
                      style={{ background: "rgba(52,211,153,.06)", border: "1px solid rgba(52,211,153,.2)" }}>
                      <CheckCircle2 size={14} style={{ color: C.green, flexShrink: 0, marginTop: 1 }} />
                      <div className="text-xs text-white leading-snug">{item}</div>
                    </div>
                  ))}
              </div>
            </Card>
            <Card className="p-5">
              <SecHead icon={<AlertTriangle size={16} />} title="Areas to Improve" sub="Focus these before your next interview" />
              <div className="space-y-2.5">
                {(r.weaknesses ?? []).length === 0
                  ? <div className="text-xs" style={{ color: C.muted }}>No weaknesses data available.</div>
                  : (r.weaknesses ?? []).map((item, i) => (
                    <div key={i} className="flex items-start gap-3 p-3 rounded-xl"
                      style={{ background: "rgba(239,68,68,.06)", border: "1px solid rgba(239,68,68,.2)" }}>
                      <AlertTriangle size={14} style={{ color: C.red, flexShrink: 0, marginTop: 1 }} />
                      <div className="text-xs text-white leading-snug">{item}</div>
                    </div>
                  ))}
              </div>
            </Card>
          </div>

          {/* Question-wise Performance */}
          {qp.length > 0 && (
            <Card className="p-5">
              <SecHead icon={<BarChart2 size={16} />} title="Question-wise Performance" sub="Per-question breakdown with scores and feedback" />
              <div className="space-y-3">
                {qp.map((q, i) => (
                  <div key={i} className="p-4 rounded-xl"
                    style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold"
                          style={{ background: "rgba(168,85,247,.18)", color: C.purple }}>{q.sequence_no}</div>
                        <span className="text-xs font-bold text-white">{q.question_text}</span>
                      </div>
                      {q.grade && (
                        <span className="text-xs font-black px-2 py-0.5 rounded-md flex-shrink-0 ml-2"
                          style={{ background: `${withAlpha(gradeColor(q.grade), "18")}`, color: gradeColor(q.grade) }}>
                          {q.grade}
                        </span>
                      )}
                    </div>
                    {q.answer_text && (
                      <div className="text-xs mb-2 p-2 rounded-lg" style={{ background: C.bg, color: C.muted }}>
                        <span className="font-semibold" style={{ color: C.cyan }}>Your answer: </span>
                        {q.answer_text.length > 200 ? q.answer_text.slice(0, 200) + "…" : q.answer_text}
                      </div>
                    )}
                    {q.score !== undefined && q.score !== null && (
                      <div className="flex items-center gap-2 mt-2">
                        <div className="flex-1 h-1.5 rounded-full" style={{ background: C.border }}>
                          <div className="h-full rounded-full" style={{ width: `${q.score}%`, background: scoreColor(q.score) }} />
                        </div>
                        <span className="text-xs font-bold flex-shrink-0" style={{ color: scoreColor(q.score) }}>{Math.round(q.score)}</span>
                      </div>
                    )}
                    {q.feedback && (
                      <div className="text-xs mt-1" style={{ color: C.muted }}>{q.feedback}</div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* Missed Concepts */}
          {(r.missed_concepts ?? []).length > 0 && (
            <Card className="p-5">
              <SecHead icon={<XCircle size={16} />} title="Frequently Missed Concepts" sub="Topics that need attention" />
              <div className="flex flex-wrap gap-2">
                {(r.missed_concepts ?? []).map((mc, i) => (
                  <span key={i} className="px-3 py-1.5 rounded-xl text-xs font-medium"
                    style={{ background: "rgba(239,68,68,.08)", border: "1px solid rgba(239,68,68,.2)", color: C.red }}>
                    {mc}
                  </span>
                ))}
              </div>
            </Card>
          )}

          {/* Recommended Topics + Next Steps */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <Card className="p-5">
              <SecHead icon={<BookOpen size={16} />} title="Recommended Topics" sub="Study these to improve your score" />
              <div className="space-y-2">
                {(r.recommended_topics ?? []).map((t, i) => (
                  <div key={i} className="flex items-center gap-2">
                    <ArrowRight size={10} style={{ color: C.purple, flexShrink: 0 }} />
                    <span className="text-xs" style={{ color: C.text }}>{t}</span>
                  </div>
                ))}
              </div>
            </Card>
            <Card className="p-5"
              style={{ background: "linear-gradient(135deg,rgba(168,85,247,.1),rgba(34,211,238,.06))", border: "1px solid rgba(168,85,247,.3)" }}>
              <SecHead icon={<Target size={16} />} title="Next Steps" sub="Actionable recommendations" />
              <div className="space-y-2">
                {(r.next_steps ?? []).map((s, i) => (
                  <div key={i} className="flex items-start gap-2.5 p-2 rounded-xl"
                    style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                    <div className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: C.purple }} />
                    <span className="text-xs text-white">{s}</span>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Action buttons */}
          <div className="flex items-center justify-center gap-3 pb-4">
            <button onClick={() => setSelectedReport(null)}
              className="flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold"
              style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.muted }}>
              <ChevronLeft size={15} /> All Reports
            </button>
            <button
              onClick={() => handleDownloadPdf(r)}
              disabled={downloading}
              className="flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold"
              style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.muted }}>
              {downloading ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />} Download PDF
            </button>
            <button onClick={onRetake}
              className="flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-bold text-white"
              style={{ background: C.grad, boxShadow: "0 4px 20px rgba(168,85,247,.35)" }}>
              <Plus size={15} /> New Interview
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ─── List view ───
  return (
    <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: "none" }}>
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "rgba(168,85,247,.14)", color: C.purple }}>
                <ClipboardList size={18} />
              </div>
              <h1 className="text-xl font-bold text-white">Interview Reports</h1>
            </div>
            <p className="text-sm ml-12" style={{ color: C.muted }}>
              View and download your <Grad>AI-generated interview evaluations</Grad>
            </p>
          </div>
          <button onClick={onRetake}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-white"
            style={{ background: C.grad, boxShadow: "0 4px 16px rgba(168,85,247,.3)" }}>
            <Plus size={15} /> New Interview
          </button>
        </div>

        {/* Loading state */}
        {loadingList && (
          <div className="flex items-center justify-center py-20">
            <div className="flex flex-col items-center gap-4">
              <Loader2 size={32} className="animate-spin" style={{ color: C.purple }} />
              <span className="text-sm" style={{ color: C.muted }}>Loading reports…</span>
            </div>
          </div>
        )}

        {/* Error state */}
        {!loadingList && listError && (
          <Card className="p-8 text-center">
            <AlertTriangle size={32} className="mx-auto mb-3" style={{ color: C.red }} />
            <div className="text-sm font-bold text-white mb-2">Failed to load reports</div>
            <div className="text-xs mb-4" style={{ color: C.muted }}>{listError}</div>
            <button onClick={() => { setLoadingList(true); reportsApi.list().then(setReports).catch(e => setListError(e.message)).finally(() => setLoadingList(false)); }}
              className="px-4 py-2 rounded-xl text-xs font-semibold" style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.muted }}>
              Try again
            </button>
          </Card>
        )}

        {/* Empty state */}
        {!loadingList && !listError && reports.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 gap-6">
            <div className="w-20 h-20 rounded-3xl flex items-center justify-center"
              style={{ background: "rgba(168,85,247,.1)", border: "1px solid rgba(168,85,247,.2)" }}>
              <ClipboardList size={36} style={{ color: C.purple }} />
            </div>
            <div className="text-center">
              <div className="text-lg font-bold text-white mb-2">No reports yet</div>
              <div className="text-sm" style={{ color: C.muted }}>Complete a mock interview to generate your first AI evaluation report.</div>
            </div>
            <button onClick={onRetake}
              className="flex items-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-white"
              style={{ background: C.grad, boxShadow: "0 4px 16px rgba(168,85,247,.3)" }}>
              <Play size={15} fill="white" /> Start Mock Interview
            </button>
          </div>
        )}

        {/* Reports list */}
        {!loadingList && !listError && reports.length > 0 && (
          <div className="space-y-3">
            {reports.map((r) => (
              <Card key={r.id} className="p-5 cursor-pointer hover:scale-[1.01] transition-transform"
                onClick={() => openReport(r.id)}
                style={{ border: `1px solid ${C.border}` }}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    {/* Score circle */}
                    <div className="w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0 text-lg font-black"
                      style={{ background: `${withAlpha(scoreColor(r.overall_score), "18")}`, color: scoreColor(r.overall_score), border: `1px solid ${withAlpha(scoreColor(r.overall_score), "30")}` }}>
                      {r.overall_score !== undefined ? Math.round(r.overall_score) : "–"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="text-sm font-bold text-white truncate">{r.target_role ?? "Interview"}</span>
                        {r.interview_type && <Pill label={r.interview_type} color={C.cyan} />}
                        {r.difficulty && <Pill label={r.difficulty} color={r.difficulty === "Hard" ? C.red : r.difficulty === "Medium" ? C.amber : C.green} />}
                      </div>
                      <div className="flex items-center gap-4 text-xs" style={{ color: C.muted }}>
                        <span className="flex items-center gap-1"><Calendar size={11} />{formatDate(r.interview_date)}</span>
                        {r.technical_score !== undefined && (
                          <span className="flex items-center gap-1"><Code2 size={11} />Tech: {Math.round(r.technical_score)}</span>
                        )}
                        {r.communication_score !== undefined && (
                          <span className="flex items-center gap-1"><Mic size={11} />Comm: {Math.round(r.communication_score)}</span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                    <button onClick={e => { e.stopPropagation(); handleDownloadPdf(r); }}
                      disabled={downloading}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all hover:opacity-80"
                      style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.muted }}>
                      <Download size={12} /> PDF
                    </button>
                    <button type="button" onClick={e => { e.stopPropagation(); openReport(r.id); }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-white"
                      style={{ background: "rgba(168,85,247,.15)", border: "1px solid rgba(168,85,247,.3)", color: C.purple }}>
                      <Eye size={12} /> View
                    </button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

// ═══
// SHARED UTILITIES FOR NEW PAGES
// ═══

// ═══
// SHARED UTILITIES FOR NEW PAGES
// ═══


export function ReportsRouteWrapper({ onRetake, fallbackReportId }: { onRetake: () => void; fallbackReportId?: number }) {
  const { id } = useParams();
  const parsedId = id ? Number(id) : fallbackReportId;
  return <ReportsPage initialReportId={Number.isFinite(parsedId) ? parsedId : undefined} onRetake={onRetake} />;
}

export default ReportsPage;
