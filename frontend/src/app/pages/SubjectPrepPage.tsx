import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { C, withAlpha, Grad, Card, ChartTip, Pill, SecHead } from "../shared/uiPrimitives";
import { SUBJECTS, diffColor } from "../shared/prepData";
import { Check, Target, TrendingUp, Sparkles, BookOpen, ChevronLeft, Zap,
  Flame, Download, Plus,
  Briefcase, Star, Layers, AlertTriangle, BookMarked,
  Play, BarChart3, Clock, Crosshair, ExternalLink, Bookmark,
} from "lucide-react";
import {
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, AreaChart, Area,
} from "recharts";
import { subjectsApi, type QuestionItem, type TopicStatusItem,
} from "../../lib/api";

const HR_COMPANY_MODULES = [
  {
    company: "TCS",
    subjects: [
      { name: "Aptitude", playlist: "https://www.youtube.com/playlist?list=PLqM7alHXFySEgUZPe57fURJrIt6rXZisW" },
      { name: "Logical Reasoning", playlist: "https://www.youtube.com/playlist?list=PLpyc33gOcbVC2wRtQXK8Gdt1VFjeVY4ea" },
      { name: "Verbal Ability", playlist: "https://www.youtube.com/playlist?list=PLqM7alHXFySErksMR-z2wxFMTDV-uiDUO" },
      { name: "Coding Questions", playlist: "https://www.youtube.com/playlist?list=PLqM7alHXFySFSlR00usGeOFRpcFUVYkMp" },
      { name: "Technical + HR", playlist: "https://www.youtube.com/playlist?list=PLQeHvLUoYw4JohWUNsbNWZ9h2A2migmMz" },
    ],
  },
  {
    company: "Infosys",
    subjects: [
      { name: "Aptitude", playlist: "https://www.youtube.com/playlist?list=PL3JmT-xgOMNy5r3QBTRzv32LFUTXBmKf2" },
      { name: "Logical Reasoning", playlist: "https://www.youtube.com/playlist?list=PLMRzSgKIPksyIOSa05lBj45y2zdX3qy_p" },
      { name: "Verbal Ability", playlist: "https://www.youtube.com/watch?v=nEKTf8f9_Ac" },
      { name: "Coding Practice", playlist: "https://www.youtube.com/playlist?list=PLKtofb3HgEyxHTpgE5IvKHrwWihIEzhHc" },
      { name: "Technical + HR", playlist: "https://www.youtube.com/playlist?list=PLd5_GYDTZQDYweay7EEL5TkCINRi0Rd6d" },
    ],
  },
  { company: "Accenture", playlist: "https://www.youtube.com/playlist?list=PLKtofb3HgEyyVYpMYF4mT5Ha7zR4nfRuO" },
  {
    company: "Cognizant",
    subjects: [
      { name: "All-in-one Preparation", playlist: "https://www.youtube.com/playlist?list=PLKtofb3HgEyxlO6XOag5x4zFmLv7T6LgR" },
      { name: "Coding Practice", playlist: "https://www.youtube.com/playlist?list=PLmL3AsWWvD6ubv-WQjqkXpUmqz1dwaQyV" },
    ],
  },
  {
    company: "Capgemini",
    subjects: [
      { name: "All-in-one Preparation", playlist: "https://www.youtube.com/playlist?list=PLd5_GYDTZQDZAker8eTGTX72iccinhBog" },
    ],
  },
  {
    company: "Wipro",
    subjects: [
      { name: "All-in-one Preparation", playlist: "https://www.youtube.com/playlist?list=PLMufDeLh5x2DPgIWzaFQGkV7NOoCSqghI" },
      { name: "Coding Practice", playlist: "https://www.youtube.com/playlist?list=PL8EHEKsT4Gn6IHsUEVm0nFsualWrTWVPB" },
    ],
  },
  {
    company: "HCLTech",
    subjects: [
      { name: "All-in-one Preparation", playlist: "https://www.youtube.com/playlist?list=PLCVRCLNdg3_uBD85XApqtp6SvBRvCy5Xz" },
      { name: "HR + Technical", playlist: "https://www.youtube.com/playlist?list=PLnLMKD-oEX1zftE5ry3HkSu0mMmpxig3X" },
    ],
  },
  {
    company: "Tech Mahindra",
    subjects: [
      { name: "All-in-one Preparation", playlist: "https://www.youtube.com/playlist?list=PLHs2syZ2x5p57VcfuyzhsN51UjFzhwFxo" },
      { name: "HR + Technical", playlist: "https://www.youtube.com/playlist?list=PLSw_QAAiP2dIFhybSZ6F_3c0FlVxIgw1e" },
    ],
  },
];

function HRCompanyPrepPage({ onBack }: { onBack: () => void }) {
  return (
    <div className="flex-1 overflow-y-auto p-6" style={{ scrollbarWidth: "none" }}>
      <button onClick={onBack} className="flex items-center gap-2 text-sm mb-6" style={{ color: C.muted }}>
        <ChevronLeft size={16} /> Back to Subject Prep
      </button>
      <div className="flex items-center gap-3 mb-2">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: `${withAlpha(C.amber, "18")}`, color: C.amber }}>
          <Briefcase size={19} />
        </div>
        <h1 className="text-xl font-bold text-white">HR Interview Preparation</h1>
      </div>
      <p className="text-sm mb-6 ml-[52px]" style={{ color: C.muted }}>
        Choose a company to open its HR interview questions and preparation playlist.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {HR_COMPANY_MODULES.map(({ company, playlist, subjects }) => (
          <Card key={company} className="p-5">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center mb-4" style={{ background: `${withAlpha(C.amber, "15")}`, color: C.amber }}>
              <Briefcase size={18} />
            </div>
            <h2 className="text-base font-bold text-white mb-1">{company}</h2>
            <p className="text-xs mb-4" style={{ color: C.muted }}>
              {subjects ? "Choose a preparation area" : "Company-specific HR interview preparation"}
            </p>
            {subjects ? (
              <div className="grid grid-cols-1 gap-2">
                {subjects.map(subject => (
                  <a key={subject.name} href={subject.playlist} target="_blank" rel="noreferrer"
                    className="w-full py-2.5 px-3 rounded-xl text-xs font-semibold flex items-center justify-between gap-2"
                    style={{ background: `${withAlpha(C.red, "12")}`, color: C.text, border: `1px solid ${withAlpha(C.red, "25")}` }}>
                    <span className="flex items-center gap-2"><Play size={12} style={{ color: C.red }} /> {subject.name}</span>
                    <ExternalLink size={12} style={{ color: C.muted }} />
                  </a>
                ))}
              </div>
            ) : (
              <a href={playlist} target="_blank" rel="noreferrer"
                className="w-full py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2"
                style={{ background: `${withAlpha(C.red, "15")}`, color: C.red, border: `1px solid ${withAlpha(C.red, "30")}` }}>
                <Play size={13} /> Open Preparation Playlist <ExternalLink size={12} />
              </a>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}

function SubjectCard({ s, onSelect, selected, enrolled, onEnroll, onContinue }: {
  s: typeof SUBJECTS[0]; onSelect: () => void; selected: boolean;
  enrolled: boolean; onEnroll: () => void; onContinue: () => void;
}) {
  return (
    <div
      onClick={enrolled ? onSelect : onEnroll}
      className="rounded-2xl p-5 cursor-pointer transition-all hover:scale-[1.02] flex flex-col gap-4"
      style={{
        background: selected && enrolled
          ? `linear-gradient(135deg,${withAlpha(s.color, "18")},${withAlpha(s.color, "08")})`
          : C.card,
        border: selected && enrolled ? `1px solid ${withAlpha(s.color, "50")}` : `1px solid ${C.border}`,
        boxShadow: selected && enrolled ? `0 0 32px ${withAlpha(s.color, "18")}` : "0 4px 20px rgba(0,0,0,.25)",
        opacity: enrolled ? 1 : 0.85,
      }}
    >
      {/* Top row */}
      <div className="flex items-start justify-between">
        <div className="w-11 h-11 rounded-2xl flex items-center justify-center text-xl"
          style={{ background: `${withAlpha(s.color, "18")}`, border: `1px solid ${withAlpha(s.color, "30")}` }}>
          {s.icon}
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
            style={{ background: `${withAlpha(diffColor(s.difficulty), "15")}`, color: diffColor(s.difficulty) }}>
            {s.difficulty}
          </span>
          {enrolled && s.streak > 0 && (
            <div className="flex items-center gap-1 text-xs" style={{ color: C.amber }}>
              <Flame size={11} /> {s.streak}d
            </div>
          )}
        </div>
      </div>

      {/* Name + tags */}
      <div>
        <div className="text-sm font-bold text-white mb-2">{s.name}</div>
        <div className="flex flex-wrap gap-1">
          {s.tags.slice(0, 3).map(t => (
            <span key={t} className="text-xs px-2 py-0.5 rounded-md"
              style={{ background: C.surface, color: C.muted, border: `1px solid ${C.border}` }}>{t}</span>
          ))}
        </div>
      </div>

      {/* Progress (only if enrolled) */}
      {enrolled ? (
        <div>
          <div className="flex justify-between text-xs mb-1.5">
            <span style={{ color: C.muted }}>{s.done}/{s.total} topics</span>
            <span className="font-bold" style={{ color: s.color }}>{s.progress}%</span>
          </div>
          <div className="h-2 rounded-full" style={{ background: C.border }}>
            <div className="h-full rounded-full transition-all"
              style={{ width: `${s.progress}%`, background: s.color, boxShadow: `0 0 8px ${withAlpha(s.color, "50")}` }} />
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2 text-xs" style={{ color: C.muted }}>
          <BookOpen size={11} /> Self-paced learning path
        </div>
      )}

      {/* CTA */}
      {enrolled ? (
        <button
          onClick={e => { e.stopPropagation(); onContinue(); }}
          className="w-full py-2 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-2 transition-all hover:opacity-90"
          style={{ background: selected ? s.color : C.surface, border: `1px solid ${selected ? s.color : C.border}`, color: selected ? "#fff" : C.muted }}>
          <Play size={11} fill={selected ? "#fff" : "none"} />
          {s.progress > 0 ? "Continue Learning" : "Start Learning"}
        </button>
      ) : (
        <button
          onClick={e => { e.stopPropagation(); onEnroll(); }}
          className="w-full py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all hover:opacity-90"
          style={{ background: `${withAlpha(s.color, "15")}`, border: `1px solid ${withAlpha(s.color, "30")}`, color: s.color }}>
          <Plus size={11} /> Enroll in this Course
        </button>
      )}
    </div>
  );
}

function SubjectDetailPanel({ s }: { s: typeof SUBJECTS[0] }) {
  const [topics, setTopics] = useState<TopicStatusItem[]>(s.id === "hr" ? [
    ...HR_COMPANY_MODULES.map(({ company, playlist }, index) => ({
      name: `${company} HR Interview Preparation`, done: false, q: 0, current: index === 0, ytLink: playlist,
    })),
  ] : [
    { name: "Arrays & Strings", done: true, q: 24, current: false, ytLink: s.ytLink },
    { name: "Linked Lists", done: true, q: 18, current: false, ytLink: s.ytLink },
    { name: "Binary Trees", done: true, q: 21, current: false, ytLink: s.ytLink },
    { name: "Binary Search Trees", done: false, q: 15, current: true, ytLink: s.ytLink },
    { name: "Heaps & Priority Queues", done: false, q: 12, current: false, ytLink: s.ytLink },
    { name: "Graphs (BFS/DFS)", done: false, q: 20, current: false, ytLink: s.ytLink },
    { name: "Dynamic Programming", done: false, q: 28, current: false, ytLink: s.ytLink },
  ]);
  const [questions, setQuestions] = useState<QuestionItem[]>([]);
  const [bookmarkedIds, setBookmarkedIds] = useState<Set<number>>(new Set());
  const [activeQuestionId, setActiveQuestionId] = useState<number | null>(null);
  const [answerDraft, setAnswerDraft] = useState("");
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [answerFeedback, setAnswerFeedback] = useState<Record<number, { score: number; feedback: string; is_correct: boolean; correct_answer?: string | null }>>({});
  const [subjectError, setSubjectError] = useState<string | null>(null);
  const [showAllQuestions, setShowAllQuestions] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (!s || !s.id) return;
    let cancelled = false;
    const resolveAndLoad = async () => {
      try {
        let numericId: number | null = (s as typeof s & { backendId?: number }).backendId ?? null;
        if (!numericId && /^\d+$/.test(String(s.id))) {
          numericId = Number(s.id);
        }
        if (!numericId) {
          const allSubjects = await subjectsApi.getAll({ limit: 50, offset: 0 });
          const match = allSubjects.find((item) => item.subject_name.toLowerCase() === s.name.toLowerCase());
          if (match) numericId = match.id;
        }
        if (!numericId || cancelled) return;

        const [detailRes, qRes, bmRes] = await Promise.all([
          subjectsApi.getDetail(numericId),
          subjectsApi.getQuestions(numericId, { limit: 50, offset: 0 }),
          subjectsApi.getBookmarks({ limit: 100, offset: 0 }).catch(() => []),
        ]);
        if (cancelled) return;
        if (detailRes?.topics?.length) {
          setTopics(detailRes.topics);
        }
        if (qRes?.length) {
          setQuestions(qRes);
        }
        setBookmarkedIds(new Set(bmRes.map((b) => b.question_id)));
      } catch (err: unknown) {
        if (!cancelled) {
          setSubjectError(err instanceof Error ? err.message : "Failed to load subject details.");
        }
      }
    };
    void resolveAndLoad();
    return () => {
      cancelled = true;
    };
  }, [s]);

  const mockScores = [
    { test: "Mock 1", score: 62 }, { test: "Mock 2", score: 71 },
    { test: "Mock 3", score: 68 }, { test: "Mock 4", score: 79 }, { test: "Mock 5", score: 84 },
  ];
  const weakAreas = [
    { area: "Graph Algorithms", score: 42, color: C.red },
    { area: "Dynamic Programming", score: 55, color: C.amber },
    { area: "Segment Trees", score: 38, color: C.red },
  ];
  const importantQs = questions.map(q => ({
    q: q.question, freq: q.difficulty === "Hard" ? "Very High" : "Medium", tag: q.difficulty || "Interview", id: q.id, completed: q.completed
  }));

  const handleToggleBookmark = async (questionId: number) => {
    const isBookmarked = bookmarkedIds.has(questionId);
    try {
      if (isBookmarked) {
        await subjectsApi.removeBookmark(questionId);
        setBookmarkedIds((prev) => {
          const next = new Set(prev);
          next.delete(questionId);
          return next;
        });
      } else {
        await subjectsApi.addBookmark(questionId);
        setBookmarkedIds((prev) => new Set([...prev, questionId]));
      }
    } catch (err: unknown) {
      setSubjectError(err instanceof Error ? err.message : "Failed to update bookmark.");
    }
  };

  const handleAnswerSubmit = async (questionId: number) => {
    if (!answerDraft.trim() || submittingAnswer) return;
    setSubmittingAnswer(true);
    setSubjectError(null);
    try {
      const res = await subjectsApi.submitAnswer(questionId, answerDraft.trim());
      setAnswerFeedback((prev) => ({
        ...prev,
        [questionId]: {
          score: res.score,
          feedback: res.feedback || "Answer evaluated.",
          is_correct: res.is_correct,
          correct_answer: res.correct_answer,
        },
      }));
      setQuestions((prev) =>
        prev.map((q) => (q.id === questionId ? { ...q, completed: res.is_correct || q.completed, score: res.score } : q)),
      );
      setAnswerDraft("");
    } catch (err: unknown) {
      setSubjectError(err instanceof Error ? err.message : "Failed to evaluate answer.");
    } finally {
      setSubmittingAnswer(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Stats strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Completed", value: `${s.done}/${s.total}`, color: s.color, icon: <Check size={14} /> },
          { label: "Practice Qs", value: "428", color: C.cyan, icon: <Target size={14} /> },
          { label: "Mock Tests", value: "5 done", color: C.green, icon: <BarChart3 size={14} /> },
          { label: "Avg Score", value: "73%", color: C.amber, icon: <TrendingUp size={14} /> },
        ].map(st => (
          <div key={st.label} className="p-3 rounded-2xl" style={{ background: `${withAlpha(st.color, "10")}`, border: `1px solid ${withAlpha(st.color, "25")}` }}>
            <div className="flex items-center gap-1.5 mb-1" style={{ color: st.color }}>{st.icon}<span className="text-xs">{st.label}</span></div>
            <div className="text-lg font-black text-white">{st.value}</div>
          </div>
        ))}
      </div>

      {/* Topic progress tracker */}
      <Card id="topic-tracker" className="p-5">
        <SecHead
          icon={<Layers size={16} />}
          title={s.id === "hr" ? "Company Interview Modules" : "Topic Progress Tracker"}
          sub={s.id === "hr" ? "Choose a company to open its HR interview playlist" : `${s.name} — chapter by chapter`}
        />
        <div className="space-y-2">
          {topics.map(t => (
            <div key={t.name} 
              onClick={() => { if (t.ytLink) window.open(t.ytLink, "_blank"); }}
              className={`flex items-center gap-3 p-3 rounded-xl transition-colors ${t.ytLink ? "cursor-pointer hover:scale-[1.01]" : ""}`}
              style={{ background: t.current ? `${withAlpha(s.color, "10")}` : C.surface, border: `1px solid ${t.current ? s.color + "40" : C.border}` }}>
              <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
                style={{ background: t.done ? `${withAlpha(C.green, "20")}` : t.current ? `${withAlpha(s.color, "20")}` : C.border, border: `1px solid ${t.done ? C.green : t.current ? s.color : C.border}` }}>
                {t.done ? <Check size={10} style={{ color: C.green }} /> : t.current ? <Play size={9} style={{ color: s.color }} fill={s.color} /> : null}
              </div>
              <span className="flex-1 text-xs font-medium" style={{ color: t.done ? C.muted : t.current ? C.text : C.muted }}>
                {t.name}
              </span>
              {t.ytLink && <Pill label="Watch Playlist" color={C.red} />}
              {t.current && <Pill label="In Progress" color={s.color} />}
              <span className="text-xs" style={{ color: C.muted }}>{s.id === "hr" ? "Company module" : `${t.q} questions`}</span>
              {t.done && <span className="text-xs font-semibold" style={{ color: C.green }}>✓ Done</span>}
            </div>
          ))}
        </div>
      </Card>

      {/* Practice Qs + Mock Tests grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Practice Questions */}
        <Card className="p-5">
          <SecHead icon={<Target size={16} />} title="Practice Questions"
            action={importantQs.length > 4 ? (
              <button type="button" onClick={() => setShowAllQuestions((v) => !v)} className="text-xs font-medium" style={{ color: s.color }}>
                {showAllQuestions ? "Show top 4" : `View all (${importantQs.length})`}
              </button>
            ) : undefined} />
          {subjectError && (
            <div className="mb-3 p-2.5 rounded-xl text-xs" style={{ background: "rgba(201,107,104,.12)", color: C.red }}>
              {subjectError}
            </div>
          )}
          <div className="space-y-2.5">
            {(showAllQuestions ? importantQs : importantQs.slice(0, 4)).map(q => (
              <div key={q.id} className="flex items-center gap-3 p-2.5 rounded-xl"
                style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                <div className="w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0"
                  style={{ background: q.completed ? `${withAlpha(C.green, "20")}` : C.border }}>
                  {q.completed && <Check size={10} style={{ color: C.green }} />}
                </div>
                <span className="flex-1 text-xs text-white truncate">{q.q}</span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full"
                  style={{ background: `${withAlpha(s.color, "15")}`, color: s.color }}>{q.tag}</span>
              </div>
            ))}
            {importantQs.length === 0 && (
              <div className="text-xs py-4 text-center" style={{ color: C.muted }}>
                No questions loaded for this subject yet.
              </div>
            )}
          </div>
          {importantQs[0] && (
            <button type="button" onClick={() => setActiveQuestionId(importantQs[0].id)} className="w-full mt-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2"
              style={{ background: `${withAlpha(s.color, "15")}`, color: s.color, border: `1px solid ${withAlpha(s.color, "30")}` }}>
              <Play size={11} /> Start Practice Session
            </button>
          )}
        </Card>

        {/* Mock Test Section */}
        <Card className="p-5">
          <SecHead icon={<BarChart3 size={16} />} title="Mock Test Scores" sub="Recent benchmark trend" />
          <ResponsiveContainer width="100%" height={160}>
            <BarChart id="dash-mock-bar" data={mockScores} margin={{ top: 4, right: 4, left: -24, bottom: 0 }} barSize={24}>
              <CartesianGrid strokeDasharray="3 3" stroke={C.border} vertical={false} />
              <XAxis dataKey="test" tick={{ fill: C.muted, fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis domain={[0, 100]} tick={{ fill: C.muted, fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTip />} />
              <Bar dataKey="score" name="Score" radius={[5, 5, 0, 0]} fill={s.color} fillOpacity={0.8} />
            </BarChart>
          </ResponsiveContainer>
          <button type="button" onClick={() => navigate("/interview")} className="w-full mt-3 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 text-white"
            style={{ background: C.grad }}>
            <Play size={11} /> Take New Mock Test
          </button>
        </Card>
      </div>

      {/* Important Interview Questions */}
      <Card className="p-5">
        <SecHead icon={<Star size={16} />} title="Practice & Evaluate Answers"
          sub="Write your own answer to receive AI rubric feedback and bookmark key questions" />
        <div className="space-y-3">
          {(showAllQuestions ? importantQs : importantQs.slice(0, 6)).map((q, i) => {
            const isOpen = activeQuestionId === q.id;
            const evalItem = answerFeedback[q.id];
            const bookmarked = bookmarkedIds.has(q.id);
            return (
              <div key={q.id} className="p-3.5 rounded-xl space-y-2.5"
                style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                <div className="flex items-start gap-3">
                  <div className="text-xs font-black w-5 flex-shrink-0 mt-0.5" style={{ color: C.border }}>
                    #{String(i + 1).padStart(2, "0")}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-white leading-snug mb-1.5">{q.q}</div>
                    <div className="flex items-center gap-2">
                      <Pill label={q.tag} color={s.color} />
                      <span className="text-xs" style={{ color: q.freq === "Very High" ? C.red : C.muted }}>
                        {q.freq} frequency
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      type="button"
                      aria-label={bookmarked ? "Remove bookmark" : "Bookmark question"}
                      onClick={() => void handleToggleBookmark(q.id)}
                      className="p-1.5 rounded-lg"
                      style={{ background: bookmarked ? `${withAlpha(C.amber, "20")}` : C.card, color: bookmarked ? C.amber : C.muted }}
                    >
                      <Bookmark size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveQuestionId(isOpen ? null : q.id);
                        setAnswerDraft("");
                      }}
                      className="text-xs px-2.5 py-1 rounded-lg font-semibold"
                      style={{ background: q.completed ? `${withAlpha(C.green, "15")}` : `${withAlpha(s.color, "15")}`, color: q.completed ? C.green : s.color }}>
                      {isOpen ? "Close" : q.completed ? "Done · Retry" : "Answer"}
                    </button>
                  </div>
                </div>
                {isOpen && (
                  <div className="pt-2 space-y-2 border-t" style={{ borderColor: C.border }}>
                    <textarea
                      value={answerDraft}
                      onChange={(e) => setAnswerDraft(e.target.value)}
                      placeholder="Write your answer here..."
                      rows={3}
                      className="w-full px-3 py-2 rounded-xl text-xs outline-none resize-none"
                      style={{ background: C.card, border: `1px solid ${C.border}`, color: C.text }}
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={submittingAnswer || !answerDraft.trim()}
                        onClick={() => void handleAnswerSubmit(q.id)}
                        className="px-4 py-1.5 rounded-lg text-xs font-semibold text-white disabled:opacity-60"
                        style={{ background: C.grad }}
                      >
                        {submittingAnswer ? "Evaluating..." : "Submit Answer"}
                      </button>
                    </div>
                  </div>
                )}
                {evalItem && (
                  <div className="p-2.5 rounded-lg text-xs space-y-1" style={{ background: C.card, border: `1px solid ${withAlpha(evalItem.is_correct ? C.green : C.amber, "40")}` }}>
                    <div className="font-bold" style={{ color: evalItem.is_correct ? C.green : C.amber }}>
                      Score: {evalItem.score}/100 ({evalItem.is_correct ? "Passed" : "Needs Review"})
                    </div>
                    <div style={{ color: C.text }}>{evalItem.feedback}</div>
                    {evalItem.correct_answer && (
                      <div style={{ color: C.muted }}>Reference: {evalItem.correct_answer}</div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Weak Areas + AI Recommendations row */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Weak Areas */}
        <Card className="p-5">
          <SecHead icon={<AlertTriangle size={16} />} title="Weak Areas Analysis"
            sub="Topics needing the most attention" />
          <div className="space-y-3">
            {weakAreas.map(w => (
              <div key={w.area}>
                <div className="flex justify-between text-xs mb-1.5">
                  <span className="font-medium text-white">{w.area}</span>
                  <span className="font-bold" style={{ color: w.color }}>{w.score}%</span>
                </div>
                <div className="h-2 rounded-full" style={{ background: C.border }}>
                  <div className="h-full rounded-full" style={{ width: `${w.score}%`, background: w.color }} />
                </div>
              </div>
            ))}
            <button type="button" onClick={() => navigate("/roadmap")} className="w-full mt-1 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-2"
              style={{ background: "rgba(239,68,68,.1)", color: C.red, border: "1px solid rgba(239,68,68,.25)" }}>
              <Target size={11} /> Practice Weak Areas in Roadmap
            </button>
          </div>
        </Card>

        {/* AI Recommended Topics */}
        <Card className="p-5">
          <SecHead icon={<Sparkles size={16} />} title="AI Recommended Topics"
            sub="Based on your weak areas and exam patterns" />
          <div className="space-y-2.5">
            {[
              { topic: "Kruskal's & Prim's Algorithm", reason: "Frequently asked, not practiced yet", icon: "ALGO" },
              { topic: "Fenwick Tree (BIT)", reason: "Common in competitive coding rounds", icon: "TREE" },
              { topic: "Trie Data Structure", reason: "Appears in 67% of string-related FAANG questions", icon: "READ" },
            ].map(r => (
              <div key={r.topic} className="flex items-start gap-2.5 p-3 rounded-xl"
                style={{ background: "rgba(168,85,247,.07)", border: "1px solid rgba(168,85,247,.2)" }}>
                <span className="text-base flex-shrink-0">{r.icon}</span>
                <div>
                  <div className="text-xs font-semibold text-white">{r.topic}</div>
                  <div className="text-xs mt-0.5" style={{ color: C.muted }}>{r.reason}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Study Streak + Daily Goal */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Study Streak */}
        <Card className="p-5 relative overflow-hidden"
          style={{ background: "linear-gradient(135deg,rgba(245,158,11,.12),rgba(239,68,68,.08))", border: "1px solid rgba(245,158,11,.35)" }}>
          <div className="flex items-start justify-between mb-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <Flame size={18} style={{ color: C.amber }} />
                <span className="text-sm font-bold text-white">Study Streak</span>
              </div>
              <div className="text-xs" style={{ color: C.muted }}>Keep it going — consistency beats intensity</div>
            </div>
            <div className="text-center">
              <div className="text-4xl font-black" style={{ color: C.amber }}>{s.streak}</div>
              <div className="text-xs" style={{ color: C.muted }}>days</div>
            </div>
          </div>
          <div className="flex gap-1">
            {Array.from({ length: 14 }).map((_, i) => (
              <div key={i} className="flex-1 h-5 rounded"
                style={{ background: i < s.streak ? C.amber : C.border, opacity: i < s.streak ? 0.7 + i * 0.02 : 1 }} />
            ))}
          </div>
          <div className="text-xs mt-2" style={{ color: C.muted }}>Last 14 days — {s.streak} active</div>
        </Card>

        {/* Daily Goal */}
        <Card className="p-5">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-center gap-2">
              <Crosshair size={16} style={{ color: C.cyan }} />
              <span className="text-sm font-bold text-white">Daily Goal</span>
            </div>
            <span className="text-xs font-semibold" style={{ color: C.cyan }}>3/5 done</span>
          </div>
          <div className="space-y-2">
            {[
              { label: "Solve 5 practice questions", done: true },
              { label: "Complete 1 topic module", done: true },
              { label: "Review yesterday's notes", done: true },
              { label: "Take 1 mock quiz", done: false },
              { label: "Watch 1 concept video", done: false },
            ].map((g, i) => (
              <div key={i} className="flex items-center gap-2.5">
                <div className="w-4 h-4 rounded flex items-center justify-center flex-shrink-0"
                  style={{ background: g.done ? `${withAlpha(C.green, "20")}` : C.surface, border: `1px solid ${g.done ? C.green : C.border}` }}>
                  {g.done && <Check size={9} style={{ color: C.green }} />}
                </div>
                <span className="text-xs" style={{ color: g.done ? C.muted : C.text, textDecoration: g.done ? "line-through" : "none" }}>
                  {g.label}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Quick Revision Notes */}
      <Card className="p-5">
        <SecHead icon={<BookMarked size={16} />} title="Quick Revision Notes"
          sub={`Key concepts for ${s.name}`} />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {[
            { title: "Big O Cheat Sheet", preview: "O(1) < O(log n) < O(n) < O(n log n) < O(n²)...", tag: "Complexity" },
            { title: "Sorting Algorithms", preview: "QuickSort avg O(n log n), MergeSort stable O(n log n), HeapSort...", tag: "Sorting" },
            { title: "Tree Traversals", preview: "Inorder (LNR), Preorder (NLR), Postorder (LRN). BFS uses queue...", tag: "Trees" },
            { title: "Graph Representations", preview: "Adjacency matrix: O(V²) space. Adjacency list: O(V+E) space...", tag: "Graphs" },
          ].map(n => (
            <div key={n.title} className="p-3.5 rounded-xl cursor-pointer hover:border-purple-500/40 transition-colors"
              style={{ background: C.surface, border: `1px solid ${C.border}` }}>
              <div className="flex items-start justify-between mb-1.5">
                <span className="text-xs font-semibold text-white">{n.title}</span>
                <Pill label={n.tag} color={s.color} />
              </div>
              <div className="text-xs leading-relaxed font-mono" style={{ color: C.muted, fontSize: 11 }}>{n.preview}</div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

function SubjectPrepPage({
  enrolled, setEnrolled, subjectsList, setSubjectsList
}: {
  enrolled: Set<string>; setEnrolled: React.Dispatch<React.SetStateAction<Set<string>>>;
  subjectsList: typeof SUBJECTS; setSubjectsList: React.Dispatch<React.SetStateAction<typeof SUBJECTS>>;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [hrCourseOpen, setHrCourseOpen] = useState(false);
  const [enrollPreview, setEnrollPreview] = useState<string | null>(null);
  const [subjectsLoadError, setSubjectsLoadError] = useState<string | null>(null);

  useEffect(() => {
    subjectsApi.getAll({ limit: 50, offset: 0 })
      .then((remote) => {
        if (!remote?.length) return;
        setSubjectsList((prev) =>
          prev.map((local) => {
            const match = remote.find((r) => r.subject_name.toLowerCase() === local.name.toLowerCase());
            return match
              ? {
                  ...local,
                  backendId: match.id,
                  progress: Math.round(match.progress),
                  done: match.done_topics,
                  total: match.total_topics || local.total,
                  streak: match.streak,
                }
              : local;
          }),
        );
      })
      .catch((err: unknown) => {
        setSubjectsLoadError(err instanceof Error ? err.message : "Could not sync subjects from backend.");
      });
  }, [setSubjectsList]);

  const enrolledSubjects = subjectsList.filter(s => enrolled.has(s.id));
  const selectedSubject = selected ? subjectsList.find(s => s.id === selected) : null;

  const overallProgress = enrolledSubjects.length > 0
    ? Math.round(enrolledSubjects.reduce((a, s) => a + s.progress, 0) / enrolledSubjects.length)
    : 0;
  const totalDone = enrolledSubjects.reduce((a, s) => a + s.done, 0);
  const totalTopics = enrolledSubjects.reduce((a, s) => a + s.total, 0);

  const radarData = enrolledSubjects.slice(0, 6).map(s => ({ subject: s.name.split(" ")[0], A: s.progress }));

  const handleEnroll = (id: string) => {
    setEnrolled(prev => new Set([...prev, id]));
    setEnrollPreview(null);
    setSelected(id);
  };

  const previewSubject = enrollPreview ? subjectsList.find(s => s.id === enrollPreview) : null;

  if (hrCourseOpen && selectedSubject?.id === "hr") {
    return <HRCompanyPrepPage onBack={() => setHrCourseOpen(false)} />;
  }

  return (
    <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: "none" }}>
      {/* Enrollment Confirmation Modal */}
      {previewSubject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4"
          style={{ background: "rgba(13,23,36,0.88)", backdropFilter: "blur(12px)" }}>
          <div className="w-full max-w-md rounded-2xl p-8"
            style={{ background: C.card, border: `1px solid ${withAlpha(previewSubject.color, "40")}`, boxShadow: "0 32px 80px rgba(0,0,0,.6)" }}>
            {/* Icon */}
            <div className="flex justify-center mb-6">
              <div className="w-20 h-20 rounded-2xl flex items-center justify-center text-3xl"
                style={{ background: `${withAlpha(previewSubject.color, "18")}`, border: `1px solid ${withAlpha(previewSubject.color, "30")}`, boxShadow: `0 0 40px ${withAlpha(previewSubject.color, "20")}` }}>
                {previewSubject.icon}
              </div>
            </div>
            {/* Text */}
            <div className="text-center mb-6">
              <h2 className="text-xl font-black text-white mb-2">{previewSubject.name}</h2>
              <p className="text-sm mb-4" style={{ color: C.muted }}>{previewSubject.description}</p>
              {/* Course meta */}
              <div className="grid grid-cols-3 gap-3 mt-4">
                {[
                  { label: "Learning mode", value: "Self-paced", icon: <Clock size={14} /> },
                  { label: "Difficulty", value: previewSubject.difficulty, icon: <Zap size={14} /> },
                  { label: "Free", value: "100%", icon: <Check size={14} /> },
                ].map(m => (
                  <div key={m.label} className="p-3 rounded-xl text-center"
                    style={{ background: `${withAlpha(previewSubject.color, "10")}`, border: `1px solid ${withAlpha(previewSubject.color, "25")}` }}>
                    <div className="flex justify-center mb-1" style={{ color: previewSubject.color }}>{m.icon}</div>
                    <div className="text-sm font-black text-white">{m.value}</div>
                    <div className="text-xs" style={{ color: C.muted }}>{m.label}</div>
                  </div>
                ))}
              </div>
            </div>
            {/* Tags */}
            <div className="flex flex-wrap justify-center gap-2 mb-6">
              {previewSubject.tags.map((t: string) => (
                <span key={t} className="text-xs px-2.5 py-1 rounded-lg"
                  style={{ background: `${withAlpha(previewSubject.color, "15")}`, color: previewSubject.color, border: `1px solid ${withAlpha(previewSubject.color, "30")}` }}>{t}</span>
              ))}
            </div>
            {/* Buttons */}
            <div className="flex gap-3">
              <button onClick={() => setEnrollPreview(null)}
                className="flex-1 py-3 rounded-xl text-sm font-semibold"
                style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.muted }}>
                Not now
              </button>
              <button onClick={() => handleEnroll(previewSubject.id)}
                className="flex-1 py-3 rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2"
                style={{ background: C.grad, boxShadow: "0 8px 20px rgba(49,83,109,.4)" }}>
                <Plus size={14} /> Enroll Now
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="p-6">
        {/* Page header */}
        {subjectsLoadError && (
          <div className="mb-4 p-3 rounded-xl text-xs" style={{ background: "rgba(201,107,104,.12)", border: "1px solid rgba(201,107,104,.3)", color: C.red }}>
            {subjectsLoadError}
          </div>
        )}
        <div className="flex items-start justify-between mb-6">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "rgba(168,85,247,.14)", color: C.purple }}>
                <BookOpen size={18} />
              </div>
              <h1 className="text-xl font-bold text-white">Subject-wise Preparation</h1>
            </div>
            <p className="text-sm ml-12" style={{ color: C.muted }}>
              Enroll in subjects and master core CS topics with <Grad>AI-powered learning</Grad>.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {enrolledSubjects.length > 0 && selectedSubject && (
              <button 
                onClick={() => {
                  // Simulate progress increment when launching learning content
                  const step = Math.ceil(selectedSubject.total * 0.1); // add 10% progress
                  const newDone = Math.min(selectedSubject.done + step, selectedSubject.total);
                  const newProgress = Math.round((newDone / selectedSubject.total) * 100);
                  const newStreak = Math.max(selectedSubject.streak, 1);
                  
                  setSubjectsList(prev => prev.map(s => 
                    s.id === selectedSubject.id ? { ...s, done: newDone, progress: newProgress, streak: newStreak } : s
                  ));
                  
                  if (selectedSubject.id === "hr") {
                    setHrCourseOpen(true);
                    return;
                  }
                  
                  // Open YouTube playlist link in new tab
                  window.open(selectedSubject.ytLink, "_blank");
                }}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold text-white shadow-lg transition-transform hover:scale-105"
                style={{ background: C.grad }}>
                <Play size={16} fill="#fff" /> {selectedSubject.progress > 0 ? "Continue Learning" : "Start Learning"}
              </button>
            )}
            {enrolledSubjects.length > 0 && (
              <button className="flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-medium"
                style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.muted }}>
                <Download size={14} /> Export
              </button>
            )}
          </div>
        </div>

        {/* Overall stats — only shown after at least one enrollment */}
        {enrolledSubjects.length > 0 ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {[
              { label: "Overall Progress", value: `${overallProgress}%`, icon: <TrendingUp size={16} />, color: C.purple },
              { label: "Topics Completed", value: `${totalDone}/${totalTopics}`, icon: <Check size={16} />, color: C.cyan },
              { label: "Enrolled Subjects", value: `${enrolledSubjects.length}/${subjectsList.length}`, icon: <BookOpen size={16} />, color: C.green },
              { label: "Active Streak", value: `${enrolledSubjects.reduce((max, s) => Math.max(max, s.streak), 0)}d`, icon: <Flame size={16} />, color: C.amber },
            ].map(st => (
              <Card key={st.label} className="p-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
                  style={{ background: `${withAlpha(st.color, "18")}`, color: st.color }}>{st.icon}</div>
                <div>
                  <div className="text-lg font-black text-white">{st.value}</div>
                  <div className="text-xs" style={{ color: C.muted }}>{st.label}</div>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <div className="mb-6 p-5 rounded-2xl flex items-center gap-4"
            style={{ background: `${withAlpha(C.purple, "08")}`, border: `1px solid ${withAlpha(C.purple, "25")}` }}>
            <div className="w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: `${withAlpha(C.purple, "18")}`, color: C.purple }}>
              <BookOpen size={22} />
            </div>
            <div>
              <div className="text-sm font-bold text-white mb-1">Start by enrolling in a subject</div>
              <div className="text-xs" style={{ color: C.muted }}>Click any subject card below to preview and enroll. Each course is completely free.</div>
            </div>
          </div>
        )}

        {/* Subject cards grid */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 mb-6">
          {subjectsList.map(s => (
            <SubjectCard
              key={s.id}
              s={s}
              selected={selected === s.id}
              enrolled={enrolled.has(s.id)}
              onSelect={() => setSelected(s.id)}
              onEnroll={() => setEnrollPreview(s.id)}
              onContinue={() => {
                const step = Math.ceil(s.total * 0.1); 
                const newDone = Math.min(s.done + step, s.total);
                const newProgress = Math.round((newDone / s.total) * 100);
                const newStreak = Math.max(s.streak, 1);
                setSubjectsList(prev => prev.map(sub => sub.id === s.id ? { ...sub, done: newDone, progress: newProgress, streak: newStreak } : sub));
                
                if (s.id === "hr") {
                  setSelected(s.id);
                  setHrCourseOpen(true);
                  return;
                }
                
                window.open(s.ytLink, "_blank");
              }}
            />
          ))}
        </div>

        {/* Charts & Detail — only shown if enrolled in at least one subject */}
        {enrolledSubjects.length > 0 ? (
          <>
            {/* Recent Learning Progress + Radar */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-6">
              <Card className="md:col-span-2 p-5">
                <SecHead icon={<BarChart3 size={16} />} title="Recent Learning Progress"
                  sub="Weekly topic completion trend" />
                <ResponsiveContainer width="100%" height={200}>
                  <AreaChart id="sp-progress-area"
                    data={[
                      { day: "Mon", dsa: 0, dbms: 0, os: 0 },
                      { day: "Tue", dsa: 0, dbms: 0, os: 0 },
                      { day: "Wed", dsa: 0, dbms: 0, os: 0 },
                      { day: "Thu", dsa: 0, dbms: 0, os: 0 },
                      { day: "Fri", dsa: 0, dbms: 0, os: 0 },
                      { day: "Sat", dsa: 0, dbms: 0, os: 0 },
                      { day: "Sun", dsa: 0, dbms: 0, os: 0 },
                    ]}
                    margin={{ top: 4, right: 4, left: -20, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke={C.border} />
                    <XAxis dataKey="day" tick={{ fill: C.muted, fontSize: 10 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: C.muted, fontSize: 10 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTip />} />
                    <Area type="monotone" dataKey="dsa" stroke={C.purple} fill={C.purple} fillOpacity={0.15} strokeWidth={2} name="DSA" />
                    <Area type="monotone" dataKey="os" stroke={C.cyan} fill={C.cyan} fillOpacity={0.12} strokeWidth={2} name="OS" />
                    <Area type="monotone" dataKey="dbms" stroke={C.green} fill="none" strokeWidth={2} name="DBMS" />
                  </AreaChart>
                </ResponsiveContainer>
              </Card>

              <Card className="p-5">
                <SecHead icon={<Crosshair size={16} />} title="Subject Mastery Radar" />
                <ResponsiveContainer width="100%" height={200}>
                  <RadarChart id="sp-mastery-radar" data={radarData} margin={{ top: 8, right: 24, bottom: 8, left: 24 }}>
                    <PolarGrid stroke={C.border} />
                    <PolarAngleAxis dataKey="subject" tick={{ fill: C.muted, fontSize: 9 }} />
                    <PolarRadiusAxis domain={[0, 100]} tick={false} />
                    <Radar dataKey="A" stroke={C.purple} fill={C.purple} fillOpacity={0.18} strokeWidth={2} />
                    <Tooltip content={<ChartTip />} />
                  </RadarChart>
                </ResponsiveContainer>
              </Card>
            </div>

            {/* Detail panel for selected subject */}
            {selectedSubject && (
              <>
                <div className="flex items-center gap-3 mb-5 p-4 rounded-2xl"
                  style={{ background: `${withAlpha(selectedSubject.color, "10")}`, border: `1px solid ${withAlpha(selectedSubject.color, "35")}` }}>
                  <span className="text-2xl">{selectedSubject.icon}</span>
                  <div>
                    <div className="text-sm font-bold text-white">Detailed View: {selectedSubject.name}</div>
                    <div className="text-xs" style={{ color: C.muted }}>
                      {selectedSubject.progress}% complete · {selectedSubject.done}/{selectedSubject.total} topics
                    </div>
                  </div>
                  <div className="ml-auto">
                    <Pill label={selectedSubject.difficulty} color={diffColor(selectedSubject.difficulty)} />
                  </div>
                </div>
                <SubjectDetailPanel key={selectedSubject.id} s={selectedSubject} />
              </>
            )}
          </>
        ) : null}
      </div>
    </div>
  );
}


export default SubjectPrepPage;
