import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2, Edit3, History, Loader2, Map, Plus, RefreshCw, Save, Sparkles } from "lucide-react";
import {
  roadmapApi,
  type RoadmapData,
  type RoadmapSkillAssessment,
  type RoadmapWeekItem,
} from "../../lib/api";
import { C, withAlpha } from "../shared/uiPrimitives";

const DEFAULT_22_SKILLS: RoadmapSkillAssessment[] = [
  { skill: "Arrays & Hashing", current_level: 3, target_level: 5 },
  { skill: "Trees & Graphs", current_level: 2, target_level: 5 },
  { skill: "Dynamic Programming", current_level: 2, target_level: 4 },
  { skill: "Operating Systems", current_level: 3, target_level: 4 },
  { skill: "DBMS & Normalization", current_level: 3, target_level: 5 },
  { skill: "SQL Query Optimization", current_level: 3, target_level: 5 },
  { skill: "Computer Networks", current_level: 2, target_level: 4 },
  { skill: "Object-Oriented Design", current_level: 3, target_level: 5 },
  { skill: "System Design", current_level: 2, target_level: 4 },
  { skill: "REST API Design", current_level: 3, target_level: 5 },
  { skill: "Authentication & Security", current_level: 2, target_level: 4 },
  { skill: "Python / Backend Runtime", current_level: 3, target_level: 5 },
  { skill: "TypeScript / JavaScript", current_level: 3, target_level: 5 },
  { skill: "React & State Management", current_level: 3, target_level: 5 },
  { skill: "Testing & Debugging", current_level: 2, target_level: 4 },
  { skill: "Git & Code Reviews", current_level: 4, target_level: 5 },
  { skill: "Docker & Containers", current_level: 2, target_level: 4 },
  { skill: "CI/CD Pipelines", current_level: 2, target_level: 4 },
  { skill: "Caching & Redis", current_level: 2, target_level: 4 },
  { skill: "Cloud Fundamentals", current_level: 2, target_level: 4 },
  { skill: "Behavioral Storytelling", current_level: 3, target_level: 5 },
  { skill: "Technical Communication", current_level: 3, target_level: 5 },
];

export default function RoadmapPage() {
  const [roadmap, setRoadmap] = useState<RoadmapData | null>(null);
  const [history, setHistory] = useState<RoadmapData[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const [targetRole, setTargetRole] = useState("Full Stack Engineer");
  const [weeksCount, setWeeksCount] = useState(4);
  const [skills, setSkills] = useState<RoadmapSkillAssessment[]>(DEFAULT_22_SKILLS);
  const [newSkillName, setNewSkillName] = useState("");
  const [showBuilder, setShowBuilder] = useState(false);

  const [editingPlan, setEditingPlan] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftWeeks, setDraftWeeks] = useState<RoadmapWeekItem[]>([]);

  const loadRoadmap = async () => {
    setLoading(true);
    setError(null);
    try {
      const [active, hist] = await Promise.all([
        roadmapApi.getActive().catch(() => null),
        roadmapApi.history().catch(() => []),
      ]);
      setRoadmap(active);
      setHistory(hist || []);
      if (!active) setShowBuilder(true);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to load roadmap.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRoadmap();
  }, []);

  const updateSkillLevel = (index: number, field: "current_level" | "target_level", val: number) => {
    setSkills((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: Math.max(1, Math.min(5, val)) } : item)),
    );
  };

  const handleAddSkill = () => {
    const trimmed = newSkillName.trim();
    if (!trimmed) return;
    if (skills.some((s) => s.skill.toLowerCase() === trimmed.toLowerCase())) return;
    setSkills((prev) => [...prev, { skill: trimmed, current_level: 2, target_level: 4 }]);
    setNewSkillName("");
  };

  const handleGenerate = async (regenerate = false) => {
    if (generating) return;
    if (skills.length < 20) {
      setError("Please assess at least 20 skills before generating your roadmap.");
      return;
    }
    setGenerating(true);
    setError(null);
    setNotice(null);
    try {
      const data = await roadmapApi.generate({
        target_role: targetRole.trim() || "Software Engineer",
        weeks: weeksCount,
        skills,
        regenerate,
      });
      setRoadmap(data);
      setShowBuilder(false);
      setNotice(regenerate ? "Generated a new roadmap and archived your previous plan." : "Personalized roadmap generated!");
      toast.success(regenerate ? "Generated new roadmap!" : "Personalized roadmap generated!");
      const hist = await roadmapApi.history().catch(() => []);
      setHistory(hist);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Roadmap generation failed.");
    } finally {
      setGenerating(false);
    }
  };

  const handleToggleItem = async (itemId: string) => {
    if (!roadmap || togglingId) return;
    const isDone = (roadmap.completed_items || []).includes(itemId);
    setTogglingId(itemId);
    setError(null);
    try {
      const updated = await roadmapApi.patch({ item_id: itemId, completed: !isDone });
      setRoadmap(updated);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to update task progress.");
    } finally {
      setTogglingId(null);
    }
  };

  const startEditing = () => {
    if (!roadmap) return;
    setDraftTitle(roadmap.roadmap_title);
    setDraftWeeks(JSON.parse(JSON.stringify(roadmap.weeks || [])) as RoadmapWeekItem[]);
    setEditingPlan(true);
  };

  const savePlanEdits = async () => {
    if (!roadmap || savingEdit) return;
    setSavingEdit(true);
    setError(null);
    try {
      const updated = await roadmapApi.patch({
        roadmap_title: draftTitle.trim() || roadmap.roadmap_title,
        weeks: draftWeeks,
      });
      setRoadmap(updated);
      setEditingPlan(false);
      setNotice("Roadmap changes saved.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Failed to save roadmap changes.");
    } finally {
      setSavingEdit(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto p-6" style={{ scrollbarWidth: "none" }}>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: "rgba(95,139,137,.16)", color: C.purple }}>
                <Map size={18} />
              </div>
              <h1 className="text-xl font-bold text-white">AI Personalized Roadmap</h1>
            </div>
            <p className="text-sm ml-11" style={{ color: C.muted }}>
              Assess 20+ skills to identify gaps and follow an adaptive week-by-week plan.
            </p>
          </div>
          {roadmap && (
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setShowBuilder((v) => !v)}
                className="px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }}
              >
                <RefreshCw size={13} /> {showBuilder ? "Hide Skill Matrix" : "Reassess & Regenerate"}
              </button>
              {!editingPlan && (
                <button
                  type="button"
                  onClick={startEditing}
                  className="px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5"
                  style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.cyan }}
                >
                  <Edit3 size={13} /> Edit Plan
                </button>
              )}
            </div>
          )}
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-xl text-xs flex items-center gap-2" style={{ background: withAlpha(C.red, "1F"), border: `1px solid ${C.red}`, color: C.red }}>
            <AlertTriangle size={14} /> {error}
          </div>
        )}

        {notice && (
          <div className="p-3 rounded-xl text-xs flex items-center gap-2" style={{ background: "rgba(155,175,156,.12)", border: "1px solid rgba(155,175,156,.35)", color: C.green }}>
            <CheckCircle2 size={14} /> {notice}
          </div>
        )}

        {loading ? (
          <div className="py-16 flex justify-center">
            <Loader2 size={28} className="animate-spin" style={{ color: C.purple }} />
          </div>
        ) : (
          <>
            {(showBuilder || !roadmap) && (
              <div className="rounded-2xl p-6 space-y-5" style={{ background: C.card, border: `1px solid ${C.border}` }}>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-white">Skill Self-Assessment ({skills.length}/20+ skills)</h2>
                    <p className="text-xs" style={{ color: C.muted }}>Rate current and target proficiency (1–5) across your core competencies.</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      value={targetRole}
                      onChange={(e) => setTargetRole(e.target.value)}
                      placeholder="Target Role"
                      aria-label="Target Role"
                      className="px-3 py-2 rounded-xl text-xs outline-none"
                      style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }}
                    />
                    <select
                      value={weeksCount}
                      onChange={(e) => setWeeksCount(Number(e.target.value))}
                      aria-label="Plan Duration"
                      className="px-3 py-2 rounded-xl text-xs outline-none"
                      style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }}
                    >
                      {[2, 4, 6, 8, 12].map((w) => (
                        <option key={w} value={w}>{w} Weeks</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1">
                  {skills.map((item, idx) => (
                    <div key={item.skill} className="p-3 rounded-xl flex items-center justify-between gap-2" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                      <span className="text-xs font-medium text-white truncate">{item.skill}</span>
                      <div className="flex items-center gap-2 flex-shrink-0 text-xs" style={{ color: C.muted }}>
                        <label className="flex items-center gap-1">
                          Now
                          <input
                            type="number"
                            min={1}
                            max={5}
                            value={item.current_level}
                            onChange={(e) => updateSkillLevel(idx, "current_level", Number(e.target.value))}
                            className="w-11 px-1.5 py-1 rounded text-center text-white"
                            style={{ background: C.card, border: `1px solid ${C.border}` }}
                          />
                        </label>
                        <label className="flex items-center gap-1">
                          Goal
                          <input
                            type="number"
                            min={1}
                            max={5}
                            value={item.target_level ?? 5}
                            onChange={(e) => updateSkillLevel(idx, "target_level", Number(e.target.value))}
                            className="w-11 px-1.5 py-1 rounded text-center text-white"
                            style={{ background: C.card, border: `1px solid ${C.border}` }}
                          />
                        </label>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <input
                      value={newSkillName}
                      onChange={(e) => setNewSkillName(e.target.value)}
                      placeholder="Add custom skill..."
                      className="px-3 py-2 rounded-xl text-xs outline-none"
                      style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }}
                    />
                    <button
                      type="button"
                      onClick={handleAddSkill}
                      className="px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1"
                      style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.cyan }}
                    >
                      <Plus size={13} /> Add Skill
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={generating}
                    onClick={() => void handleGenerate(Boolean(roadmap))}
                    className="px-5 py-2.5 rounded-xl text-xs font-bold text-white flex items-center gap-2 disabled:opacity-60"
                    style={{ background: C.grad }}
                  >
                    {generating ? <Loader2 size={14} className="animate-spin" /> : <Sparkles size={14} />}
                    {generating ? "Generating Roadmap..." : roadmap ? "Regenerate (Archive Current)" : "Generate AI Roadmap"}
                  </button>
                </div>
              </div>
            )}

            {roadmap && (
              <div className="space-y-5">
                <div className="rounded-2xl p-6 space-y-4" style={{ background: C.card, border: `1px solid ${C.border}` }}>
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1 flex-1 min-w-[200px]">
                      {editingPlan ? (
                        <input
                          value={draftTitle}
                          onChange={(e) => setDraftTitle(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl text-base font-bold text-white outline-none"
                          style={{ background: C.surface, border: `1px solid ${C.border}` }}
                        />
                      ) : (
                        <h2 className="text-lg font-bold text-white">{roadmap.roadmap_title}</h2>
                      )}
                      <div className="flex flex-wrap items-center gap-2 text-xs" style={{ color: C.muted }}>
                        <span>Target: {roadmap.target_role}</span>
                        <span>·</span>
                        <span>Status: {roadmap.status}</span>
                        {roadmap.fallback_used && (
                          <span className="px-2 py-0.5 rounded-full" style={{ background: "rgba(198,165,116,.15)", color: C.amber }}>
                            Deterministic fallback plan
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-2xl font-black" style={{ color: C.green }}>{Math.round(roadmap.progress_percentage)}%</div>
                      <div className="text-xs" style={{ color: C.muted }}>Completed</div>
                    </div>
                  </div>
                  <div className="h-2 rounded-full overflow-hidden" style={{ background: C.surface }}>
                    <div className="h-full transition-all" style={{ width: `${Math.min(100, roadmap.progress_percentage)}%`, background: C.grad }} />
                  </div>
                  {editingPlan && (
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingPlan(false)}
                        className="px-3 py-1.5 rounded-xl text-xs font-semibold"
                        style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.muted }}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={savingEdit}
                        onClick={() => void savePlanEdits()}
                        className="px-4 py-1.5 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 disabled:opacity-60"
                        style={{ background: C.grad }}
                      >
                        <Save size={13} /> {savingEdit ? "Saving..." : "Save Plan"}
                      </button>
                    </div>
                  )}
                </div>

                {roadmap.skill_gaps.length > 0 && (
                  <div className="rounded-2xl p-5" style={{ background: C.card, border: `1px solid ${C.border}` }}>
                    <h3 className="text-sm font-bold text-white mb-3">Priority Skill Gaps</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                      {roadmap.skill_gaps.slice(0, 9).map((gap) => (
                        <div key={gap.skill} className="p-3 rounded-xl flex items-center justify-between text-xs" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                          <div>
                            <div className="font-semibold text-white">{gap.skill}</div>
                            <div style={{ color: C.muted }}>Level {gap.current_level} → {gap.target_level}</div>
                          </div>
                          <span
                            className="px-2 py-0.5 rounded-full font-semibold"
                            style={{
                              background: gap.priority === "High" ? "rgba(201,107,104,.16)" : "rgba(198,165,116,.16)",
                              color: gap.priority === "High" ? C.red : C.amber,
                            }}
                          >
                            {gap.priority}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-4">
                  {(editingPlan ? draftWeeks : roadmap.weeks).map((week, wIdx) => (
                    <div key={week.week} className="rounded-2xl p-5 space-y-3" style={{ background: C.card, border: `1px solid ${C.border}` }}>
                      <div className="flex items-center justify-between gap-2">
                        {editingPlan ? (
                          <input
                            value={week.focus}
                            onChange={(e) => {
                              const next = [...draftWeeks];
                              next[wIdx] = { ...next[wIdx], focus: e.target.value };
                              setDraftWeeks(next);
                            }}
                            className="flex-1 px-3 py-1.5 rounded-lg text-sm font-bold text-white outline-none"
                            style={{ background: C.surface, border: `1px solid ${C.border}` }}
                          />
                        ) : (
                          <div className="text-sm font-bold text-white">Week {week.week}: {week.focus}</div>
                        )}
                      </div>
                      <div className="space-y-2">
                        {week.tasks.map((task, tIdx) => {
                          const completed = (roadmap.completed_items || []).includes(task.id);
                          return (
                            <div key={task.id} className="flex items-center justify-between gap-3 p-3 rounded-xl" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                              <label className="flex items-center gap-3 flex-1 cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={completed}
                                  disabled={editingPlan || togglingId === task.id}
                                  onChange={() => void handleToggleItem(task.id)}
                                />
                                {editingPlan ? (
                                  <input
                                    value={task.title}
                                    onChange={(e) => {
                                      const next = [...draftWeeks];
                                      const tasks = [...next[wIdx].tasks];
                                      tasks[tIdx] = { ...tasks[tIdx], title: e.target.value };
                                      next[wIdx] = { ...next[wIdx], tasks };
                                      setDraftWeeks(next);
                                    }}
                                    className="flex-1 px-2 py-1 rounded text-xs text-white outline-none"
                                    style={{ background: C.card, border: `1px solid ${C.border}` }}
                                  />
                                ) : (
                                  <span className={`text-xs ${completed ? "line-through opacity-60" : "text-white"}`}>{task.title}</span>
                                )}
                              </label>
                              <div className="flex items-center gap-2 text-xs flex-shrink-0" style={{ color: C.muted }}>
                                <span>{task.skill}</span>
                                <span>·</span>
                                <span>{task.estimated_hours}h</span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {history.length > 0 && (
              <div className="rounded-2xl p-5 space-y-2.5" style={{ background: C.card, border: `1px solid ${C.border}` }}>
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <History size={15} style={{ color: C.purple }} /> Roadmap History ({history.length})
                </div>
                {history.map((item) => (
                  <div key={item.id} className="flex items-center justify-between p-3 rounded-xl text-xs" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                    <div>
                      <span className="font-semibold text-white">{item.roadmap_title}</span>
                      <span className="ml-2" style={{ color: C.muted }}>({item.target_role})</span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full" style={{ color: item.status === "active" ? C.green : C.muted }}>
                      {item.status} · {Math.round(item.progress_percentage)}%
                    </span>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
