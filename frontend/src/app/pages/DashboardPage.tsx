import { useState, useEffect } from "react";
import { useAuth } from "../AuthContext";
import { C, withAlpha, Grad, Card, ChartTip, SecHead } from "../shared/uiPrimitives";
import { SUBJECTS } from "../shared/prepData";
import {
  Mic, Target, TrendingUp, BookOpen,
  FileText, Zap,
  Flame, Download, BarChart3,
} from "lucide-react";
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell,
  RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Radar,
} from "recharts";
import {
  dashboardApi, settingsApi,
  type DashboardRange, type DashboardMetrics,
} from "../../lib/api";

function ProgressDashboardPage({
  enrolled, onNavigate, subjectsList,
}: {
  enrolled: Set<string>; onNavigate: (p: string) => void; subjectsList: typeof SUBJECTS;
}) {
  const { user } = useAuth();
  const [range, setRange] = useState<DashboardRange>("week");
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    dashboardApi
      .getMetrics(range)
      .then((data) => {
        if (!cancelled) setMetrics(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load dashboard metrics.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [range]);

  const handleExport = async () => {
    if (exporting) return;
    setExporting(true);
    try {
      const payload = await settingsApi.exportData();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `crackit_dashboard_export_${range}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to export dashboard data.");
    } finally {
      setExporting(false);
    }
  };

  const overallPct = Math.round(metrics?.overall_progress ?? 0);
  const interviewsDone = metrics?.mock_interviews_done ?? 0;
  const streak = metrics?.study_streak ?? user?.streak_count ?? 0;
  const dailyGoals = metrics?.daily_goals ?? [];
  const goalsCompleted = dailyGoals.reduce((total, goal) => total + Math.min(goal.completed, goal.target), 0);
  const totalGoals = dailyGoals.reduce((total, goal) => total + goal.target, 0);
  const activityData = metrics?.line_chart ?? [];
  const progressBreakdown = metrics?.bar_chart ?? [];
  const completionData = metrics?.pie_chart ?? [];
  const skillScores = metrics?.radar_chart ?? [];
  const interviewHistory = metrics?.interview_history ?? [];
  const analysisHistory = metrics?.analysis_history ?? [];
  const recentActivity = metrics?.recent_activity ?? [];

  return (
    <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: "none" }}>
      <div className="p-6 space-y-5 max-w-6xl mx-auto w-full">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(168,85,247,.14)", color: C.purple }}>
                <BarChart3 size={18} />
              </div>
              <h1 className="text-xl font-bold text-white">Progress Dashboard</h1>
            </div>
            <p className="text-sm ml-12" style={{ color: C.muted }}>Your complete learning journey with <Grad>AI-powered insights</Grad>.</p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 rounded-xl" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
              {(["week", "month", "all"] as const).map(r => (
                <button key={r} type="button" onClick={() => setRange(r)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
                  style={{ background: range === r ? C.grad : "transparent", color: range === r ? "#fff" : C.muted }}>
                  {r === "week" ? "This Week" : r === "month" ? "This Month" : "All Time"}
                </button>
              ))}
            </div>
            <button type="button" disabled={exporting} onClick={() => void handleExport()}
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium disabled:opacity-60"
              style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.muted }}>
              <Download size={13} /> {exporting ? "Exporting..." : "Export"}
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl text-xs" style={{ background: "rgba(201,107,104,.12)", border: "1px solid rgba(201,107,104,.35)", color: C.red }}>
            {error}
          </div>
        )}

        {/* KPI cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { label: "Overall progress", value: `${overallPct}%`, icon: <TrendingUp size={16} />, color: C.purple, sub: loading ? "Syncing..." : "Across active subjects & domains" },
            { label: "Mock interviews", value: String(interviewsDone), icon: <Mic size={16} />, color: C.cyan, sub: metrics?.average_interview_score ? `Avg score ${Math.round(metrics.average_interview_score)}%` : "Take your first mock interview" },
            { label: "Study streak", value: `${streak} days`, icon: <Flame size={16} />, color: C.amber, sub: "Study daily to build a streak" },
            { label: "Today's goals", value: `${goalsCompleted}/${totalGoals}`, icon: <Target size={16} />, color: C.green, sub: "Daily practice goals" },
          ].map(s => (
            <Card key={s.label} className="p-4">
              <div className="flex items-center gap-2.5 mb-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${withAlpha(s.color, "18")}`, color: s.color }}>{s.icon}</div>
              </div>
              <div className="text-2xl font-black mb-0.5" style={{ color: s.color }}>{s.value}</div>
              <div className="text-xs font-bold text-white mb-1">{s.label}</div>
              <div className="text-xs" style={{ color: C.muted }}>{s.sub}</div>
            </Card>
          ))}
        </div>

        <Card className="p-5">
          <SecHead icon={<Target size={16} />} title="Daily Goals" sub="Progress from today's completed activity" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {dailyGoals.map((goal) => {
              const progress = goal.target > 0 ? Math.min(100, (goal.completed / goal.target) * 100) : 0;
              return (
                <div key={goal.id} className="p-3 rounded-xl" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <span className="text-xs font-semibold text-white">{goal.label}</span>
                    <span className="text-xs font-bold flex-shrink-0" style={{ color: C.cyan }}>{goal.completed}/{goal.target}</span>
                  </div>
                  <div className="h-2 rounded-full" style={{ background: C.border }}>
                    <div className="h-full rounded-full" style={{ width: `${progress}%`, background: C.grad }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <Card className="p-5">
            <SecHead
              icon={<TrendingUp size={16} />}
              title={range === "week" ? "Weekly Activity" : range === "month" ? "Monthly Activity" : "Activity Over Time"}
              sub="Completed practice questions and generated interview reports"
            />
            {activityData.length > 0 ? (
              <ResponsiveContainer width="100%" height={230}>
                <LineChart id="pd-activity-line" data={activityData} margin={{ top: 4, right: 4, left: -22, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                  <XAxis dataKey="period" tick={{ fill: C.muted, fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: C.muted, fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTip />} />
                  <Line type="monotone" dataKey="questions" name="Questions" stroke={C.purple} strokeWidth={2} />
                  <Line type="monotone" dataKey="interviews" name="Interviews" stroke={C.cyan} strokeWidth={2} />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[230px] flex items-center justify-center text-xs" style={{ color: C.muted }}>No activity recorded yet.</div>
            )}
          </Card>

          <Card className="p-5">
            <SecHead icon={<BookOpen size={16} />} title="Subject & Domain Completion" sub="Current persisted learning progress" />
            {progressBreakdown.length > 0 ? (
              <ResponsiveContainer width="100%" height={230}>
                <BarChart id="pd-progress-bar" data={progressBreakdown} margin={{ top: 4, right: 4, left: -22, bottom: 0 }} barSize={22}>
                  <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
                  <XAxis dataKey="name" tick={{ fill: C.muted, fontSize: 10 }} axisLine={false} tickLine={false} />
                  <YAxis domain={[0, 100]} tick={{ fill: C.muted, fontSize: 10 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<ChartTip />} />
                  <Bar dataKey="progress" name="Completion %" radius={[4, 4, 0, 0]}>
                    {progressBreakdown.map((item) => <Cell key={`${item.kind}-${item.name}`} fill={item.color} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[230px] flex items-center justify-center text-xs" style={{ color: C.muted }}>No subject or domain progress recorded yet.</div>
            )}
          </Card>

          <Card className="p-5">
            <SecHead icon={<BarChart3 size={16} />} title="Practice Completion" sub="Completed versus remaining tracked questions" />
            {completionData.length > 0 ? (
              <ResponsiveContainer width="100%" height={230}>
                <PieChart id="pd-completion-pie">
                  <Pie data={completionData} dataKey="value" nameKey="name" outerRadius={78} label>
                    {completionData.map((item) => <Cell key={item.name} fill={item.color} />)}
                  </Pie>
                  <Tooltip content={<ChartTip />} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[230px] flex items-center justify-center text-xs" style={{ color: C.muted }}>Question totals are not available yet.</div>
            )}
          </Card>

          <Card className="p-5">
            <SecHead icon={<TrendingUp size={16} />} title="Interview Skills" sub="Average recorded evaluation scores for this range" />
            {skillScores.length > 0 ? (
              <ResponsiveContainer width="100%" height={230}>
                <RadarChart id="pd-skills-radar" data={skillScores}>
                  <PolarGrid stroke={C.border} />
                  <PolarAngleAxis dataKey="metric" tick={{ fill: C.muted, fontSize: 10 }} />
                  <PolarRadiusAxis domain={[0, 100]} tick={{ fill: C.muted, fontSize: 9 }} />
                  <Radar dataKey="score" name="Score" stroke={C.purple} fill={C.purple} fillOpacity={0.3} />
                  <Tooltip content={<ChartTip />} />
                </RadarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[230px] flex items-center justify-center text-xs" style={{ color: C.muted }}>No recorded interview skill scores for this range.</div>
            )}
          </Card>
        </div>

        {/* Histories & Activity */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Card className="p-5">
            <SecHead icon={<Mic size={15} />} title="Interview History" />
            {interviewHistory.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="w-12 h-12 rounded-full flex items-center justify-center mb-3" style={{ background: `${withAlpha(C.cyan, "18")}` }}>
                  <Mic size={20} style={{ color: C.cyan }} />
                </div>
                <div className="text-sm font-semibold text-white mb-1">No interviews yet</div>
                <div className="text-xs" style={{ color: C.muted }}>Take your first mock interview to see results here.</div>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto">
                {interviewHistory.map((item, idx) => (
                  <div key={`${item.type}-${idx}`} className="flex items-center justify-between p-2.5 rounded-xl text-xs" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                    <div>
                      <div className="font-semibold text-white">{item.type}</div>
                      <div style={{ color: C.muted }}>{item.date}</div>
                    </div>
                    <div className="font-black" style={{ color: item.color }}>{item.score}% ({item.grade})</div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <SecHead icon={<FileText size={15} />} title="Analysis History" />
            {analysisHistory.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="w-12 h-12 rounded-full flex items-center justify-center mb-3" style={{ background: `${withAlpha(C.green, "18")}` }}>
                  <FileText size={20} style={{ color: C.green }} />
                </div>
                <div className="text-sm font-semibold text-white mb-1">No analyses yet</div>
                <div className="text-xs" style={{ color: C.muted }}>Upload your resume or LinkedIn profile to get started.</div>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto">
                {analysisHistory.map((item, idx) => (
                  <div key={`${item.name}-${idx}`} className="flex items-center justify-between p-2.5 rounded-xl text-xs" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                    <div className="min-w-0 pr-2">
                      <div className="font-semibold text-white truncate">{item.name}</div>
                      <div style={{ color: C.muted }}>{item.type} · {item.date || "Recent"}</div>
                    </div>
                    <div className="font-black flex-shrink-0" style={{ color: item.color }}>{item.score}/100</div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card className="p-5">
            <SecHead icon={<Zap size={15} />} title="Recent Activity" />
            {recentActivity.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center">
                <div className="w-12 h-12 rounded-full flex items-center justify-center mb-3" style={{ background: `${withAlpha(C.purple, "18")}` }}>
                  <Zap size={20} style={{ color: C.purple }} />
                </div>
                <div className="text-sm font-semibold text-white mb-1">No recent activity</div>
                <div className="text-xs" style={{ color: C.muted }}>Your study and interview activity will appear here.</div>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto">
                {recentActivity.map((act) => (
                  <div key={act.id} className="p-2.5 rounded-xl text-xs" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                    <div className="font-semibold text-white">{act.label}</div>
                    <div style={{ color: C.muted }}>{act.type} · {act.time}</div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <Card className="p-5">
            <SecHead icon={<BookOpen size={15} />} title="Subject Completion" sub={enrolled.size > 0 ? `${enrolled.size} subjects enrolled` : "No subjects enrolled yet"} />
            <div className="space-y-2.5">
              {enrolled.size === 0 ? (
                <div className="text-center py-4">
                  <div className="text-xs" style={{ color: C.muted, marginBottom: 8 }}>You haven't enrolled in any subjects yet.</div>
                  <button type="button" onClick={() => onNavigate("/subjects")} className="px-4 py-1.5 rounded-lg text-xs font-semibold" style={{ background: `${withAlpha(C.purple, "15")}`, color: C.purple, border: `1px solid ${withAlpha(C.purple, "30")}` }}>Explore Subjects</button>
                </div>
              ) : (
                subjectsList.filter(s => enrolled.has(s.id)).slice(0, 5).map(s => (
                  <div key={s.id}>
                    <div className="flex justify-between text-xs mb-1"><span style={{ color: C.muted }}>{s.name.split(" ").slice(0, 2).join(" ")}</span><span className="font-bold" style={{ color: s.color }}>{s.progress}%</span></div>
                    <div className="h-2 rounded-full" style={{ background: C.border }}><div className="h-full rounded-full transition-all" style={{ width: `${s.progress}%`, background: s.color }} /></div>
                  </div>
                ))
              )}
              {enrolled.size > 0 && (
                <button type="button" onClick={() => onNavigate("/subjects")} className="w-full mt-1 py-2 rounded-xl text-xs font-semibold hover:opacity-80 transition-opacity" style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.muted }}>
                  View enrolled subjects →
                </button>
              )}
            </div>
          </Card>

          <Card className="p-5">
            <SecHead icon={<Target size={15} />} title="Quick Actions" sub="Continue your preparation" />
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { label: "Mock Interview", path: "/interview" },
                { label: "Resume Audit", path: "/resume" },
                { label: "Domain Prep", path: "/domains" },
              ].map((item) => (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => onNavigate(item.path)}
                  className="p-3 rounded-xl text-xs font-semibold text-left hover:opacity-90"
                  style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }}
                >
                  {item.label} →
                </button>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

// ═══
// PAGE 6: AI PERSONALIZED ROADMAP
// ═══

export default ProgressDashboardPage;
