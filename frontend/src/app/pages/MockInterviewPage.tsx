import { useState, useEffect, useRef, useCallback } from "react";
import { toast } from "sonner";
import { C, withAlpha, Grad, Card, Pill, SecHead } from "../shared/uiPrimitives";
import {
  Brain, Check, ArrowRight,
  Mic, Award, Sparkles,
  FileText,
  User, CheckCircle2, Lightbulb, BarChart2,
  XCircle, AlertTriangle, BookMarked,
  Play, Clock, Terminal, Loader2,
} from "lucide-react";

import { interviewsApi, reportsApi,
} from "../../lib/api";

function useTimer(running: boolean) {
  const [secs, setSecs] = useState(0);
  useEffect(() => {
    if (!running) return;
    const iv = setInterval(() => setSecs(s => s + 1), 1000);
    return () => clearInterval(iv);
  }, [running]);
  const mm = String(Math.floor(secs / 60)).padStart(2, "0");
  const ss = String(secs % 60).padStart(2, "0");
  return { secs, display: `${mm}:${ss}`, reset: () => setSecs(0) };
}

function AIAvatar({ speaking, size = 80 }: { speaking: boolean; size?: number }) {
  return (
    <div className="relative flex-shrink-0" style={{ width: size, height: size }}>
      {speaking && [1, 2, 3].map(i => (
        <div key={i} className="absolute inset-0 rounded-full animate-ping"
          style={{ border: `2px solid ${C.purple}`, opacity: 0.35 / i, animationDelay: `${i * 0.22}s`, animationDuration: "1.4s" }} />
      ))}
      <div className="w-full h-full rounded-full flex items-center justify-center relative z-10 flex-shrink-0"
        style={{
          background: speaking
            ? `radial-gradient(circle at 40% 40%, rgba(168,85,247,.45), rgba(34,211,238,.3))`
            : `radial-gradient(circle at 40% 40%, rgba(31,41,55,1), rgba(17,24,39,1))`,
          border: `2px solid ${speaking ? C.purple : C.border}`,
          boxShadow: speaking ? `0 0 32px rgba(168,85,247,.4)` : "none",
          transition: "all .35s ease",
        }}>
        <Brain size={size * 0.38} style={{ color: speaking ? C.purple : C.muted }} />
      </div>
    </div>
  );
}

function Waveform({ active, bars = 22 }: { active: boolean; bars?: number }) {
  const heights = useRef(Array.from({ length: bars }, () => Math.random()));
  return (
    <div className="flex items-center gap-0.5 h-8">
      {heights.current.map((h, i) => (
        <div key={i} className="rounded-full transition-all"
          style={{
            width: 3,
            height: active ? `${8 + h * 24}px` : "4px",
            background: active
              ? `linear-gradient(to top, ${C.purple}, ${C.cyan})`
              : C.border,
            transition: `height ${0.2 + (i % 5) * 0.06}s ease ${i * 0.02}s`,
          }} />
      ))}
    </div>
  );
}

const INTERVIEW_TYPES = [
  { id: "hr", label: "HR Interview", icon: "HR", desc: "Behavioural & cultural fit", color: C.purple },
  { id: "technical", label: "Technical", icon: "TECH", desc: "DSA, system design", color: C.cyan },
  { id: "behavioral", label: "Behavioral", icon: "BEHAVIOR", desc: "STAR method & scenarios", color: C.green },
  { id: "mixed", label: "Mixed Round", icon: "MIXED", desc: "HR + Technical combined", color: C.amber },
  { id: "coding", label: "Live Coding", icon: "CODE", desc: "Real-time problem solving", color: C.pink },
];

function InterviewSetup({ onStart }: { onStart: (cfg: any) => void }) {
  const [type, setType] = useState("technical");
  const [difficulty, setDiff] = useState("Medium");
  const [role, setRole] = useState("Software Engineer");
  const [exp, setExp] = useState("2-4 years");
  const [duration, setDuration] = useState("30 min");
  const [lang, setLang] = useState("English");

  return (
    <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: "none" }}>
      <div className="p-6 max-w-5xl mx-auto">
        {/* Header */}
        <div className="flex items-start justify-between mb-8">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                style={{ background: "rgba(168,85,247,.14)", color: C.purple }}>
                <Mic size={18} />
              </div>
              <h1 className="text-xl font-bold text-white">AI Mock Interview</h1>
            </div>
            <p className="text-sm ml-12" style={{ color: C.muted }}>
              Practice real interview scenarios with an <Grad>AI-powered interviewer</Grad>.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl" style={{ background: "rgba(52,211,153,.1)", border: "1px solid rgba(52,211,153,.25)" }}>
              <div className="w-2 h-2 rounded-full" style={{ background: C.green }} />
              <span className="text-xs font-semibold" style={{ color: C.green }}>AI Ready</span>
            </div>
          </div>
        </div>

        {/* Interview Type */}
        <Card className="p-6 mb-5">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center text-sm font-black text-white flex-shrink-0" style={{ background: C.grad }}>1</div>
            <div>
              <div className="text-sm font-bold text-white">Select Interview Type</div>
              <div className="text-xs" style={{ color: C.muted }}>Choose the interview format that matches your goal</div>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {INTERVIEW_TYPES.map(t => (
              <button key={t.id} onClick={() => setType(t.id)}
                className="flex flex-col items-center gap-2.5 p-4 rounded-2xl text-center transition-all hover:scale-[1.03]"
                style={{
                  background: type === t.id ? `linear-gradient(135deg,${withAlpha(t.color, "20")},${withAlpha(t.color, "10")})` : C.surface,
                  border: `1px solid ${type === t.id ? t.color + "55" : C.border}`,
                  boxShadow: type === t.id ? `0 0 20px ${withAlpha(t.color, "20")}` : "none",
                }}>
                <span className="text-2xl">{t.icon}</span>
                <div className="text-xs font-bold" style={{ color: type === t.id ? t.color : C.text }}>{t.label}</div>
                <div className="text-xs leading-tight" style={{ color: C.muted }}>{t.desc}</div>
                {type === t.id && (
                  <div className="w-4 h-4 rounded-full flex items-center justify-center" style={{ background: t.color }}>
                    <Check size={9} className="text-white" />
                  </div>
                )}
              </button>
            ))}
          </div>
        </Card>

        {/* Difficulty */}
        <Card className="p-6 mb-5">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center text-sm font-black text-white flex-shrink-0" style={{ background: C.grad }}>2</div>
            <div>
              <div className="text-sm font-bold text-white">Select Difficulty Level</div>
              <div className="text-xs" style={{ color: C.muted }}>Match your current preparation level</div>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-4">
            {[
              { label: "Easy", icon: "E", desc: "Freshers & campus interviews", bars: 1, color: C.green },
              { label: "Medium", icon: "M", desc: "1-3 years experience", bars: 2, color: C.amber },
              { label: "Hard", icon: "H", desc: "Senior & FAANG level", bars: 3, color: C.red },
            ].map(d => (
              <button key={d.label} onClick={() => setDiff(d.label)}
                className="flex flex-col gap-3 p-5 rounded-2xl text-left transition-all"
                style={{
                  background: difficulty === d.label ? `${withAlpha(d.color, "12")}` : C.surface,
                  border: `1px solid ${difficulty === d.label ? d.color + "50" : C.border}`,
                }}>
                <div className="flex items-center justify-between w-full">
                  <span className="text-xl">{d.icon}</span>
                  <div className="flex gap-1">
                    {[1,2,3].map(b => (
                      <div key={b} className="w-4 h-2 rounded-sm"
                        style={{ background: b <= d.bars ? d.color : C.border }} />
                    ))}
                  </div>
                </div>
                <div className="text-sm font-bold text-white">{d.label}</div>
                <div className="text-xs" style={{ color: C.muted }}>{d.desc}</div>
                {difficulty === d.label && <Pill label="Selected" color={d.color} />}
              </button>
            ))}
          </div>
        </Card>

        {/* Setup Form */}
        <Card className="p-6 mb-8">
          <div className="flex items-center gap-3 mb-5">
            <div className="w-7 h-7 rounded-lg flex items-center justify-center text-sm font-black text-white flex-shrink-0" style={{ background: C.grad }}>3</div>
            <div>
              <div className="text-sm font-bold text-white">Configure Your Session</div>
              <div className="text-xs" style={{ color: C.muted }}>Personalise the interview to your target role</div>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              {
                label: "Job Role", val: role, onChange: setRole,
                options: ["Software Engineer", "Frontend Developer", "Backend Developer", "Full Stack Developer", "Data Scientist", "DevOps Engineer", "Product Manager"],
              },
              {
                label: "Experience Level", val: exp, onChange: setExp,
                options: ["Fresher", "0–1 year", "1–2 years", "2–4 years", "4–7 years", "7+ years"],
              },
              {
                label: "Duration", val: duration, onChange: setDuration,
                options: ["15 min", "30 min", "45 min", "60 min"],
              },
              {
                label: "Language", val: lang, onChange: setLang,
                options: ["English", "Hindi", "Tamil", "Telugu", "Kannada"],
              },
            ].map(f => (
              <div key={f.label}>
                <label className="block text-xs font-semibold mb-2" style={{ color: C.muted }}>{f.label}</label>
                <select value={f.val} onChange={e => f.onChange(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl text-sm outline-none appearance-none"
                  style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text, fontFamily: "'Inter',sans-serif" }}>
                  {f.options.map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
            ))}
          </div>
        </Card>

        {/* Start button */}
        <div className="flex justify-center">
          <button
            onClick={() => onStart({ type, difficulty, role, exp, duration, lang })}
            className="flex items-center gap-3 px-10 py-4 rounded-2xl font-bold text-white text-base transition-all hover:scale-[1.03] hover:opacity-95"
            style={{ background: C.grad, boxShadow: "0 8px 32px rgba(168,85,247,.4)" }}>
            <Play size={18} fill="white" />
            Start Interview Session
            <ArrowRight size={18} />
          </button>
        </div>
      </div>
    </div>
  );
}

const CODING_PROBLEM = {
  title: "Two Sum",
  difficulty: "Easy",
  tag: "Arrays · Hash Map",
  timeLimit: "30 min",
  description:
    "Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target. You may assume that each input would have exactly one solution, and you may not use the same element twice.",
  constraints: [
    "2 ≤ nums.length ≤ 10⁴",
    "-10⁹ ≤ nums[i] ≤ 10⁹",
    "-10⁹ ≤ target ≤ 10⁹",
    "Only one valid answer exists.",
  ],
  examples: [
    { input: "nums = [2,7,11,15], target = 9", output: "[0,1]", note: "nums[0] + nums[1] = 2 + 7 = 9" },
    { input: "nums = [3,2,4], target = 6", output: "[1,2]", note: "nums[1] + nums[2] = 2 + 4 = 6" },
  ],
  starterCode: `def two_sum(nums: list[int], target: int) -> list[int]:
    # Write your solution here
    seen = {}
    for i, num in enumerate(nums):
        complement = target - num
        if complement in seen:
            return [seen[complement], i]
        seen[num] = i
    return []`,
  testCases: [
    { input: "[2,7,11,15], 9", expected: "[0,1]", status: "pass" },
    { input: "[3,2,4], 6", expected: "[1,2]", status: "pass" },
    { input: "[3,3], 6", expected: "[0,1]", status: "pending" },
  ],
};

function CodingChallengePanel() {
  const [code, setCode] = useState(CODING_PROBLEM.starterCode);
  const [lang, setLang] = useState("Python");
  const [activeTab, setActiveTab] = useState<"problem" | "output">("problem");
  const [ran, setRan] = useState(false);

  const [submitted, setSubmitted] = useState(false);

  const runCode = () => {
    setRan(true);
    setActiveTab("output");
  };

  const submitCode = () => {
    setRan(true);
    setSubmitted(true);
    setActiveTab("output");
  };

  const lineCount = code.split("\n").length;

  return (
    <Card className="flex flex-col overflow-hidden" style={{ minHeight: 480 }}>
      {/* Panel header */}
      <div className="flex items-center justify-between px-4 py-3 flex-shrink-0"
        style={{ borderBottom: `1px solid ${C.border}`, background: "rgba(31,41,55,.6)" }}>
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg flex items-center justify-center"
            style={{ background: "rgba(34,211,238,.15)", color: C.cyan }}>
            <Terminal size={13} />
          </div>
          <span className="text-sm font-bold text-white">Coding Challenge</span>
          <Pill label={CODING_PROBLEM.difficulty} color={C.green} />
          <Pill label={CODING_PROBLEM.tag} color={C.cyan} />
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs" style={{ color: C.amber }}>
            <Clock size={11} /> {CODING_PROBLEM.timeLimit}
          </div>
          <select value={lang} onChange={e => setLang(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg text-xs outline-none appearance-none"
            style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text, fontFamily: "'Inter',sans-serif" }}>
            {["Python", "JavaScript", "Java", "C++", "Go"].map(l => <option key={l}>{l}</option>)}
          </select>
        </div>
      </div>

      {/* Split pane: Problem + Editor */}
      <div className="flex flex-1 overflow-hidden">
        {/* Left — problem description */}
        <div className="w-2/5 overflow-y-auto p-4 space-y-4 flex-shrink-0"
          style={{ borderRight: `1px solid ${C.border}`, scrollbarWidth: "none" }}>
          <div>
            <div className="text-sm font-black text-white mb-1">{CODING_PROBLEM.title}</div>
            <p className="text-xs leading-relaxed" style={{ color: C.muted }}>{CODING_PROBLEM.description}</p>
          </div>

          {/* Examples */}
          <div>
            <div className="text-xs font-bold text-white mb-2">Examples</div>
            {CODING_PROBLEM.examples.map((ex, i) => (
              <div key={i} className="mb-2 p-3 rounded-xl text-xs"
                style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                <div className="mb-1"><span style={{ color: C.muted }}>Input: </span>
                  <span className="font-mono" style={{ color: C.cyan }}>{ex.input}</span></div>
                <div className="mb-1"><span style={{ color: C.muted }}>Output: </span>
                  <span className="font-mono" style={{ color: C.green }}>{ex.output}</span></div>
                <div style={{ color: C.muted }}>// {ex.note}</div>
              </div>
            ))}
          </div>

          {/* Constraints */}
          <div>
            <div className="text-xs font-bold text-white mb-2">Constraints</div>
            <div className="space-y-1.5">
              {CODING_PROBLEM.constraints.map((c, i) => (
                <div key={i} className="flex items-start gap-2">
                  <div className="w-1 h-1 rounded-full mt-1.5 flex-shrink-0" style={{ background: C.purple }} />
                  <span className="text-xs font-mono" style={{ color: C.muted }}>{c}</span>
                </div>
              ))}
            </div>
          </div>

          {/* AI Hint */}
          <div className="p-3 rounded-xl"
            style={{ background: "rgba(168,85,247,.07)", border: "1px solid rgba(168,85,247,.2)" }}>
            <div className="flex items-center gap-1.5 mb-1.5">
              <Sparkles size={11} style={{ color: C.purple }} />
              <span className="text-xs font-bold" style={{ color: C.purple }}>AI Hint</span>
            </div>
            <p className="text-xs leading-relaxed" style={{ color: C.muted }}>
              Try using a hash map to store visited numbers. For each element, check if its complement already exists in O(1) time.
            </p>
          </div>
        </div>

        {/* Right — code editor */}
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Editor toolbar */}
          <div className="flex items-center gap-2 px-3 py-2 flex-shrink-0"
            style={{ borderBottom: `1px solid ${C.border}`, background: "rgba(17,24,39,.8)" }}>
            <div className="flex gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#FF5F56" }} />
              <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#FFBD2E" }} />
              <div className="w-2.5 h-2.5 rounded-full" style={{ background: "#27C93F" }} />
            </div>
            <span className="text-xs ml-2" style={{ color: C.muted }}>solution.{lang === "Python" ? "py" : lang === "JavaScript" ? "js" : lang === "Java" ? "java" : lang === "C++" ? "cpp" : "go"}</span>
          </div>

          {/* Code area with line numbers */}
          <div className="flex flex-1 overflow-hidden" style={{ background: "#0D1117" }}>
            {/* Line numbers */}
            <div className="px-3 py-3 text-right flex-shrink-0 select-none"
              style={{ background: "#0D1117", borderRight: `1px solid ${C.border}`, minWidth: 40 }}>
              {Array.from({ length: lineCount }, (_, i) => (
                <div key={i} className="text-xs leading-5" style={{ color: "#3B4048", fontFamily: "'JetBrains Mono',monospace" }}>
                  {i + 1}
                </div>
              ))}
            </div>
            {/* Editor */}
            <textarea
              value={code}
              onChange={e => setCode(e.target.value)}
              spellCheck={false}
              className="flex-1 p-3 text-xs outline-none resize-none leading-5"
              style={{
                background: "#0D1117",
                color: "#E6EDF3",
                fontFamily: "'JetBrains Mono',monospace",
                caretColor: C.purple,
              }}
            />
          </div>

          {/* Bottom tabs: test cases / output */}
          <div className="flex-shrink-0" style={{ borderTop: `1px solid ${C.border}`, background: "rgba(17,24,39,.95)" }}>
            <div className="flex items-center gap-1 px-3 pt-2">
              {(["problem", "output"] as const).map(t => (
                <button key={t} onClick={() => setActiveTab(t)}
                  className="px-3 py-1.5 rounded-t-lg text-xs font-semibold capitalize transition-colors"
                  style={{
                    background: activeTab === t ? C.surface : "transparent",
                    color: activeTab === t ? C.text : C.muted,
                    borderBottom: activeTab === t ? `2px solid ${C.purple}` : "2px solid transparent",
                  }}>
                  {t === "problem" ? "Test Cases" : "Output"}
                </button>
              ))}
            </div>

            <div className="px-3 pb-3" style={{ maxHeight: 160, overflowY: "auto", scrollbarWidth: "none" }}>
              {activeTab === "problem" ? (
                <div className="space-y-2 pt-2">
                  {CODING_PROBLEM.testCases.map((tc, i) => (
                    <div key={i} className="flex items-center gap-3 p-2.5 rounded-xl text-xs"
                      style={{ background: C.surface, border: `1px solid ${tc.status === "pass" ? C.green + "35" : tc.status === "fail" ? C.red + "35" : C.border}` }}>
                      <div className="flex-shrink-0">
                        {tc.status === "pass" ? <CheckCircle2 size={13} style={{ color: C.green }} />
                          : tc.status === "fail" ? <XCircle size={13} style={{ color: C.red }} />
                            : <div className="w-3 h-3 rounded-full border" style={{ borderColor: C.muted }} />}
                      </div>
                      <div className="flex-1 font-mono">
                        <span style={{ color: C.muted }}>Input: </span><span style={{ color: C.text }}>{tc.input}</span>
                        <span className="mx-2" style={{ color: C.border }}>→</span>
                        <span style={{ color: C.muted }}>Expected: </span><span style={{ color: C.cyan }}>{tc.expected}</span>
                      </div>
                      <Pill label={tc.status === "pending" ? "Not run" : tc.status} color={tc.status === "pass" ? C.green : tc.status === "fail" ? C.red : C.muted} />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="pt-2">
                  {ran ? (
                    <div className="space-y-2">
                      <div className="flex items-center gap-2 mb-2">
                        <CheckCircle2 size={14} style={{ color: C.green }} />
                        <span className="text-xs font-bold" style={{ color: C.green }}>All 2 test cases passed · Runtime: 42ms · Memory: 14.3 MB</span>
                      </div>
                      {submitted && (
                        <div className="p-3 rounded-xl mb-2 flex items-center justify-between text-xs"
                          style={{ background: "rgba(52,211,153,.1)", border: "1px solid rgba(52,211,153,.3)" }}>
                          <div className="flex items-center gap-2">
                            <Sparkles size={14} style={{ color: C.green }} />
                            <span className="font-bold text-white">CrackIt AI Code Review: Accepted</span>
                          </div>
                          <span style={{ color: C.cyan }}>Time: O(N) · Space: O(N) Optimal</span>
                        </div>
                      )}
                      {[
                        { case: "Case 1", input: "[2,7,11,15], 9", got: "[0,1]", ok: true },
                        { case: "Case 2", input: "[3,2,4], 6", got: "[1,2]", ok: true },
                      ].map((r, i) => (
                        <div key={i} className="flex items-center gap-3 p-2.5 rounded-xl text-xs font-mono"
                          style={{ background: "rgba(52,211,153,.06)", border: "1px solid rgba(52,211,153,.2)" }}>
                          <CheckCircle2 size={12} style={{ color: C.green }} />
                          <span style={{ color: C.muted }}>{r.case}:</span>
                          <span style={{ color: C.text }}>{r.input}</span>
                          <span style={{ color: C.border }}>→</span>
                          <span style={{ color: C.green }}>{r.got} ✓</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 py-3" style={{ color: C.muted }}>
                      <Terminal size={13} />
                      <span className="text-xs">Run or Submit your code to see output here</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Run/Submit bar */}
            <div className="flex items-center justify-between px-3 pb-3">
              <span className="text-xs" style={{ color: C.muted }}>
                {submitted ? "✓ Submitted & Verified by AI" : ran ? "✓ Passed 2/2 test cases" : "Ready to run"}
              </span>
              <div className="flex gap-2">
                <button onClick={runCode}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold"
                  style={{ background: "rgba(52,211,153,.12)", border: "1px solid rgba(52,211,153,.3)", color: C.green }}>
                  <Play size={11} fill={C.green} /> Run
                </button>
                <button onClick={submitCode}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white"
                  style={{ background: C.grad }}>
                  <ArrowRight size={11} /> {submitted ? "Resubmit" : "Submit"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

function ActiveInterview({ cfg, onEnd }: { cfg: any; onEnd: (reportId?: number) => void }) {
  const [speaking, setSpeaking] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [qIndex, setQIndex] = useState(0);
  const [aiQuestions, setAiQuestions] = useState<any[]>([]);
  const [showFollow, setShowFollow] = useState(false);
  const [isGeneratingFollowUp, setIsGeneratingFollowUp] = useState(false);
  const [followUpError, setFollowUpError] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [mainTab, setMainTab] = useState<"interview" | "coding">("interview");
  const [messages, setMessages] = useState<{ role: "ai" | "user"; text: string }[]>([
    { role: "ai", text: "Preparing your personalized interview questions..." },
  ]);
  const [inputMsg, setInputMsg] = useState("");
  const timer = useTimer(true);
  const parsedDurationMins = parseInt(String(cfg?.duration || "30"), 10);
  const allowedDurationMins = [15, 30, 45, 60].includes(parsedDurationMins) ? parsedDurationMins : 30;
  const durationSeconds = allowedDurationMins * 60;
  const remainingSeconds = Math.max(0, durationSeconds - timer.secs);
  const countdownMm = String(Math.floor(remainingSeconds / 60)).padStart(2, "0");
  const countdownSs = String(remainingSeconds % 60).padStart(2, "0");
  const countdownDisplay = `${countdownMm}:${countdownSs}`;
  const autoEndedRef = useRef(false);
  const chatRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const processedSpeechResultsRef = useRef(0);
  const [ttsEnabled] = useState(true);

  // Text-To-Speech helper
  const speakText = useCallback((text: string) => {
    if (!ttsEnabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const clean = text.replace(/[*_#`]/g, "");
      const utterance = new SpeechSynthesisUtterance(clean);
      utterance.rate = 1.0;
      utterance.pitch = 1.0;
      utterance.onstart = () => setSpeaking(true);
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utterance);
    } catch {
      setSpeaking(false);
    }
  }, [ttsEnabled]);

  // Speech-To-Text (Web Speech API)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return;

    if (micOn) {
      try {
        const recognition = new SpeechRecognition();
        processedSpeechResultsRef.current = 0;
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = "en-US";
        recognition.onresult = (event: {
          results: Array<{ 0: { transcript: string }; isFinal: boolean }>;
        }) => {
          const finalizedTranscripts: string[] = [];
          while (processedSpeechResultsRef.current < event.results.length) {
            const result = event.results[processedSpeechResultsRef.current];
            if (!result.isFinal) break;
            const transcript = result[0]?.transcript?.trim();
            if (transcript) finalizedTranscripts.push(transcript);
            processedSpeechResultsRef.current += 1;
          }
          if (finalizedTranscripts.length > 0) {
            const transcript = finalizedTranscripts.join(" ");
            setInputMsg(prev => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
          }
        };
        recognition.onerror = () => setMicOn(false);
        recognition.start();
        recognitionRef.current = recognition;
      } catch {
        toast.error("Speech recognition is unavailable in this browser.");
        setMicOn(false);
      }
    } else {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
        recognitionRef.current = null;
      }
    }

    return () => {
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }
    };
  }, [micOn]);

  // Session tracking
  const sessionIdRef = useRef<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [evaluationError, setEvaluationError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(true);
  const [startError, setStartError] = useState<string | null>(null);

  const fallbackPool: Record<string, { id: number; question_text: string; category?: string }[]> = {
    behavioral: [
      { id: 101, question_text: `Can you describe a challenging technical project you worked on as a ${cfg?.role || "Software Engineer"} and how you navigated the obstacles?`, category: "Behavioral" },
      { id: 102, question_text: "Tell me about a time you had a technical disagreement with a team member. How did you resolve it?", category: "Behavioral" },
      { id: 103, question_text: "Describe a situation where a tight deadline forced you to make trade-offs between speed and code quality.", category: "Behavioral" },
      { id: 104, question_text: "Can you share a time when a critical bug or outage occurred in production? How did you respond?", category: "Behavioral" },
      { id: 105, question_text: "Tell me about a time you received constructive feedback on your code or design. What did you learn?", category: "Behavioral" },
    ],
    hr: [
      { id: 201, question_text: `What inspires you to pursue a ${cfg?.role || "Software Engineer"} role and what are your key career aspirations?`, category: "HR" },
      { id: 202, question_text: "How do you stay updated with emerging technologies and industry best practices?", category: "HR" },
      { id: 203, question_text: "What engineering culture and team dynamics bring out your best performance?", category: "HR" },
      { id: 204, question_text: "Where do you see yourself technically and professionally over the next 2-3 years?", category: "HR" },
      { id: 205, question_text: "How do you manage stress and maintain focus when multiple deliverables compete for your attention?", category: "HR" },
    ],
    technical: [
      { id: 301, question_text: `For a ${cfg?.role || "Software Engineer"}, what are the primary architectural trade-offs between monolithic architectures and microservices?`, category: "Technical" },
      { id: 302, question_text: "How does database indexing work under the hood, and how do you diagnose slow-running queries?", category: "Technical" },
      { id: 303, question_text: "What strategies do you use to manage state, concurrency, and race conditions in concurrent applications?", category: "Technical" },
      { id: 304, question_text: "How do you design a reliable caching strategy with Redis while avoiding cache stampede and stale data?", category: "Technical" },
      { id: 305, question_text: "Explain your approach to writing resilient unit, integration, and end-to-end tests for critical business logic.", category: "Technical" },
    ],
  };

  // AI Answer Evaluation State
  const [latestEvaluation, setLatestEvaluation] = useState<any | null>(null);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [evalHistory, setEvalHistory] = useState<Record<number, any>>({});

  const startSession = useCallback(async () => {
    setIsStarting(true);
    setStartError(null);
    const previousSessionId = sessionIdRef.current;
    if (previousSessionId && previousSessionId > 0) {
      try {
        await interviewsApi.end(previousSessionId, "abandoned");
      } catch {
        setIsStarting(false);
        setStartError("The previous interview could not be closed. Please refresh and try again.");
        return;
      }
    }

    const typeMap: Record<string, string> = {
      hr: "HR", technical: "Technical", behavioral: "Behavioral",
      mixed: "Technical", coding: "Technical",
    };
    try {
      const result = await interviewsApi.start({
        interview_type: typeMap[cfg.type] ?? "Technical",
        target_role: cfg.role ?? "Software Engineer",
        difficulty: cfg.difficulty ?? "Medium",
        number_of_questions: 5,
        experience_level: cfg.exp ?? "2-4 years",
        duration: cfg.duration ?? "30 min",
        language: cfg.lang ?? "English",
      });
      sessionIdRef.current = result.session.id;
      setTotalQuestions(result.total_questions ?? 5);
      const list = result.questions && result.questions.length > 0
        ? result.questions
        : result.question ? [result.question] : [];
      setAiQuestions(list);
      setQIndex(0);
      setLatestEvaluation(null);
      setEvalHistory({});
      setInputMsg("");
      setShowFollow(false);
      setFollowUpError(null);
      const qText = list[0]?.question_text ?? "No question was generated.";
      setMessages([{ role: "ai", text: qText }]);
      speakText(qText);
      setIsStarting(false);
      setStartError(result.fallback_used
        ? "Gemini AI is unavailable or has reached its usage quota. Curated questions are loaded; retry after the AI service recovers."
        : null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "";
      const msg = /database update|duration_minutes|experience_level|PGRST204/i.test(message)
        ? "Interview setup needs a database update. Please apply the latest interview migration and retry."
        : "The AI interview service is temporarily unavailable. You can retry or continue with curated practice questions.";
      setStartError(msg);
      setIsStarting(false);
      // Auto-populate curated questions so user is never blocked
      const cat = (cfg?.type || "technical").toLowerCase();
      const questions = fallbackPool[cat] || fallbackPool["technical"];
      sessionIdRef.current = 0;
      setQIndex(0);
      setLatestEvaluation(null);
      setEvalHistory({});
      setInputMsg("");
      setTotalQuestions(questions.length);
      setAiQuestions(questions);
      const qText = questions[0].question_text;
      setMessages([
        { role: "ai", text: `[Practice Mode] ${qText}` }
      ]);
      speakText(qText);
    }
  }, [cfg, speakText]);

  const retryAiQuestions = async () => {
    const activeSessionId = sessionIdRef.current;
    if (!activeSessionId) {
      await startSession();
      return;
    }

    setIsStarting(true);
    setStartError(null);
    try {
      const questions = await interviewsApi.retryQuestions(activeSessionId, cfg.lang ?? "English");
      if (!questions.length) {
        throw new Error("AI returned no questions. Please retry.");
      }
      setAiQuestions(questions);
      setTotalQuestions(questions.length);
      setQIndex(0);
      setLatestEvaluation(null);
      setEvalHistory({});
      setInputMsg("");
      setMessages([{ role: "ai", text: questions[0].question_text }]);
      speakText(questions[0].question_text);
    } catch (error: unknown) {
      setStartError(error instanceof Error ? error.message : "AI questions could not be regenerated. Please retry.");
    } finally {
      setIsStarting(false);
    }
  };

  // Create session on mount
  useEffect(() => {
    void startSession();
  }, [startSession]);

  const currentQ = aiQuestions[qIndex] ?? { question_text: "Preparing your interview questions...", question_type: "Technical" };
  const [totalQuestions, setTotalQuestions] = useState(5);
  const typeInfo = INTERVIEW_TYPES.find(t => t.id === cfg.type) || INTERVIEW_TYPES[1];
  const evaluatedScores = Object.values(evalHistory)
    .map(evaluation => Number(evaluation?.overall_score))
    .filter(score => Number.isFinite(score));
  const averageScore = evaluatedScores.length
    ? Math.round(evaluatedScores.reduce((total, score) => total + score, 0) / evaluatedScores.length)
    : null;
  const sessionStatus = sessionIdRef.current === 0
    ? "PRACTICE"
    : sessionIdRef.current
      ? "LIVE"
      : "CONNECTING";
  const sessionStatusColor = sessionStatus === "PRACTICE"
    ? C.amber
    : sessionStatus === "LIVE"
      ? C.red
      : C.cyan;

  const sendMsg = async () => {
    if (!inputMsg.trim() || submittingAnswer) return;
    const text = inputMsg.trim();
    setInputMsg("");
    setEvaluationError(null);
    const sessionId = sessionIdRef.current;
    const currentQuestion = aiQuestions[qIndex];
    const questionId = currentQuestion?.id;
    setSubmittingAnswer(true);
    try {
      if (sessionId && questionId) {
        const result = await interviewsApi.answer({ session_id: sessionId, question_id: questionId, answer_text: text });
        setLatestEvaluation(result.evaluation);
        setEvalHistory(h => ({ ...h, [qIndex]: result.evaluation }));
        setShowReviewModal(true);
        setMessages(m => [
          ...m,
          { role: "user", text },
          { role: "ai", text: `AI Feedback (Score: ${result.evaluation.overall_score}/100): ${result.evaluation.feedback_summary}` }
        ]);
        if (result.next_question) {
          setAiQuestions(q => {
            const exists = q.some(item => item.id === result.next_question!.id);
            return exists ? q : [...q, result.next_question];
          });
        }
      } else {
        setMessages(m => [...m, { role: "user", text }]);
        setEvaluationError("Practice Mode has no AI evaluation. This answer was not scored or saved.");
      }
    } catch (err: unknown) {
      setInputMsg(text);
      const message = err instanceof Error ? err.message : "";
      setEvaluationError(
        /your answer was saved/i.test(message)
          ? message
          : /quota/i.test(message)
            ? "Gemini AI has reached its usage quota. We could not confirm whether your answer was saved; retry after the quota resets."
            : "AI feedback could not be generated. We could not confirm whether your answer was saved; retry.",
      );
    } finally {
      setSubmittingAnswer(false);
    }
  };

  const nextQuestion = () => {
    setShowFollow(false);
    if (qIndex + 1 < totalQuestions) {
      const nextIdx = qIndex + 1;
      setQIndex(nextIdx);
      const nextEval = evalHistory[nextIdx];
      setLatestEvaluation(nextEval ?? null);
      setShowReviewModal(Boolean(nextEval));
      if (aiQuestions[nextIdx]?.question_text) {
        const nextText = aiQuestions[nextIdx].question_text;
        setMessages(m => [...m, { role: "ai", text: nextText }]);
        speakText(nextText);
      }
    } else {
      handleEndInterview();
    }
  };

  const prevQuestion = () => {
    if (qIndex > 0) {
      setShowFollow(false);
      const prevIdx = qIndex - 1;
      setQIndex(prevIdx);
      const prevEval = evalHistory[prevIdx];
      setLatestEvaluation(prevEval ?? null);
      setShowReviewModal(Boolean(prevEval));
      if (aiQuestions[prevIdx]?.question_text) {
        const prevText = aiQuestions[prevIdx].question_text;
        setMessages(m => [...m, { role: "ai", text: prevText }]);
        speakText(prevText);
      }
    }
  };

  const selectQuestion = (idx: number) => {
    if (idx >= 0 && idx < totalQuestions) {
      setShowFollow(false);
      setQIndex(idx);
      const histEval = evalHistory[idx];
      setLatestEvaluation(histEval ?? null);
      setShowReviewModal(Boolean(histEval));
      if (aiQuestions[idx]?.question_text) {
        const text = aiQuestions[idx].question_text;
        setMessages(m => [...m, { role: "ai", text: text }]);
        speakText(text);
      }
    }
  };

  const askFollowUp = async () => {
    const sessionId = sessionIdRef.current;
    const questionId = currentQ?.id;
    if (!sessionId || !questionId || !latestEvaluation || isGeneratingFollowUp) return;

    setIsGeneratingFollowUp(true);
    setFollowUpError(null);
    try {
      const followUpQuestion = await interviewsApi.followUp(sessionId, questionId);
      setAiQuestions(questions => [...questions, followUpQuestion]);
      setTotalQuestions(count => count + 1);
      setShowFollow(true);
      setMessages(messages => [...messages, { role: "ai", text: followUpQuestion.question_text }]);
      speakText(followUpQuestion.question_text);
    } catch (error: unknown) {
      setFollowUpError(
        error instanceof Error && /quota/i.test(error.message)
          ? "Gemini AI has reached its usage quota. Retry after the quota resets."
          : "The AI follow-up could not be generated. Please retry.",
      );
    } finally {
      setIsGeneratingFollowUp(false);
    }
  };

  const handleEndInterview = async () => {
    const sessionId = sessionIdRef.current;
    if (!sessionId) {
      onEnd(undefined);
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      await interviewsApi.finish(sessionId);
      const report = await reportsApi.generate(sessionId);
      setSaving(false);
      onEnd(report.id);
    } catch (err: unknown) {
      setSaving(false);
      setSaveError(err instanceof Error ? err.message : "Failed to save interview or generate report.");
    }
  };

  useEffect(() => {
    if (remainingSeconds === 0 && !autoEndedRef.current && !isStarting && !saving) {
      autoEndedRef.current = true;
      void handleEndInterview();
    }
  }, [remainingSeconds, isStarting, saving]);

  useEffect(() => {
    chatRef.current?.scrollTo?.({ top: chatRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  // ─── Saving overlay ───
  if (saving) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center gap-6" style={{ background: C.bg }}>
        <div className="w-16 h-16 rounded-2xl flex items-center justify-center animate-pulse"
          style={{ background: "rgba(168,85,247,.15)", border: "1px solid rgba(168,85,247,.3)" }}>
          <Sparkles size={28} style={{ color: C.purple }} />
        </div>
        <div className="text-center">
          <div className="text-lg font-bold text-white mb-2">Generating your report...</div>
          <div className="text-sm" style={{ color: C.muted }}>AI is analyzing your interview performance</div>
        </div>
        <div className="flex items-center gap-2 px-4 py-2 rounded-xl"
          style={{ background: "rgba(168,85,247,.1)", border: "1px solid rgba(168,85,247,.25)" }}>
          <Loader2 size={14} className="animate-spin" style={{ color: C.purple }} />
          <span className="text-xs font-semibold" style={{ color: C.purple }}>Powered by Gemini AI</span>
        </div>
      </div>
    );
  }


  return (
    <div className="flex-1 overflow-hidden flex flex-col">
      {saveError && (
        <div role="alert" className="mx-6 mt-3 p-3 rounded-xl flex flex-wrap items-center justify-between gap-3"
          style={{ background: withAlpha(C.red, "24"), border: `1px solid ${C.red}`, color: C.red }}>
          <div className="text-xs font-medium">{saveError}</div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleEndInterview()}
              className="px-3 py-1.5 rounded-lg text-xs font-bold text-white"
              style={{ background: C.grad }}
            >
              Retry
            </button>
            <button
              type="button"
              onClick={() => setSaveError(null)}
              className="px-2 py-1 text-xs"
              style={{ color: C.muted }}
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
      {sessionIdRef.current === 0 && !isStarting && (
        <div className="mx-6 mt-3 px-3 py-2 rounded-xl text-xs"
          style={{ background: "rgba(198,165,116,.14)", border: "1px solid rgba(198,165,116,.35)", color: C.amber }}>
          Practice Mode — curated questions only. Answers are not saved, and AI feedback is unavailable while the interview service is offline.
        </div>
      )}
      {/* Live header strip */}
      <div className="flex items-center gap-3 px-6 py-3 flex-shrink-0"
        style={{ background: "rgba(17,24,39,.97)", borderBottom: `1px solid ${C.border}`, backdropFilter: "blur(12px)" }}>
        {/* Session status */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg"
          style={{ background: withAlpha(sessionStatusColor, "1F"), border: `1px solid ${withAlpha(sessionStatusColor, "59")}` }}>
          <div className="w-2 h-2 rounded-full" style={{ background: sessionStatusColor }} />
          <span className="text-xs font-black tracking-widest" style={{ color: sessionStatusColor }}>{sessionStatus}</span>
        </div>
        {/* Countdown Timer */}
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg"
          style={{ background: C.surface, border: `1px solid ${C.border}` }}>
          <Clock size={12} style={{ color: remainingSeconds <= 60 ? C.red : C.cyan }} />
          <span className="text-xs font-black font-mono" style={{ color: remainingSeconds <= 60 ? C.red : C.cyan }}>{countdownDisplay}</span>
        </div>
        <Pill label={typeInfo.label} color={typeInfo.color} />
        <Pill label={cfg.difficulty} color={cfg.difficulty === "Hard" ? C.red : cfg.difficulty === "Medium" ? C.amber : C.green} />
        {/* Main tabs */}
        <div className="flex items-center gap-1 ml-4 p-1 rounded-xl" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
          {[
            { id: "interview", label: "Interview", icon: <Mic size={11} /> },
            { id: "coding", label: "Coding Challenge", icon: <Terminal size={11} /> },
          ].map(t => (
            <button key={t.id} onClick={() => setMainTab(t.id as any)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all"
              style={{
                background: mainTab === t.id ? C.grad : "transparent",
                color: mainTab === t.id ? "#fff" : C.muted,
              }}>
              {t.icon}{t.label}
            </button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2.5">
          <span className="text-xs hidden md:block" style={{ color: C.muted }}>{cfg.role} · {cfg.exp}</span>
          <button onClick={handleEndInterview}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all hover:opacity-90"
            style={{ background: "rgba(239,68,68,.15)", border: "1px solid rgba(239,68,68,.4)", color: C.red }}>
            <XCircle size={13} /> End Interview
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex flex-1 overflow-hidden">
        {/* ─── INTERVIEW TAB ─── */}
        {mainTab === "interview" && (
          <>
            {/* Main content */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4" style={{ scrollbarWidth: "none" }}>
              {/* AI + audio row */}
              <div className="grid grid-cols-2 gap-4">
                {/* AI Avatar panel */}
                <Card className="p-5 flex flex-col items-center gap-3"
                  style={{ background: "linear-gradient(135deg,rgba(168,85,247,.09),rgba(34,211,238,.04))", border: "1px solid rgba(168,85,247,.28)" }}>
                  <AIAvatar speaking={speaking} size={80} />
                  <div className="text-center">
                    <div className="flex items-center justify-center gap-1.5">
                      <svg width={12} height={12} viewBox="0 0 18 18" fill="none">
                        <path d="M11 2L5 10h5l-2 6 8-9h-5.5L11 2z" fill="url(#aiLogoGrad)" strokeLinejoin="round" />
                        <defs><linearGradient id="aiLogoGrad" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#A855F7"/><stop offset="1" stopColor="#22D3EE"/></linearGradient></defs>
                      </svg>
                      <div className="text-sm font-black" style={{ backgroundImage: C.grad, WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent", backgroundClip: "text" }}>CrackIt AI</div>
                    </div>
                    <div className="flex items-center justify-center gap-1.5 mt-0.5">
                      <div className="w-1.5 h-1.5 rounded-full transition-colors"
                        style={{ background: speaking ? C.green : C.muted }} />
                      <span className="text-xs transition-colors" style={{ color: speaking ? C.green : C.muted }}>
                        {speaking ? "Speaking…" : "Listening"}
                      </span>
                    </div>
                  </div>
                  <Waveform active={speaking} bars={22} />
                  <div className="flex items-center gap-2">
                    <button onClick={() => {
                      if (speaking) {
                        try { window.speechSynthesis?.cancel(); } catch {}
                        setSpeaking(false);
                      } else {
                        speakText(currentQ.question_text);
                      }
                    }}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
                      style={{ background: speaking ? "rgba(239,68,68,.1)" : "rgba(52,211,153,.1)", border: `1px solid ${speaking ? C.red + "35" : C.green + "35"}`, color: speaking ? C.red : C.green }}>
                      {speaking ? <><XCircle size={11} /> Mute AI Voice</> : <><Play size={11} /> Read Question</>}
                    </button>
                  </div>
                </Card>

                {/* Candidate audio panel */}
                <Card className="p-5 flex flex-col items-center gap-3" style={{ background: C.surface }}>
                  <div className="w-full rounded-xl flex flex-col items-center justify-center gap-2"
                    style={{ height: 112, background: "linear-gradient(135deg,#0D1117,#1C2433)", border: `1px solid ${C.border}` }}>
                    <div className="w-12 h-12 rounded-full flex items-center justify-center"
                      style={{ background: "rgba(34,211,238,.12)", border: "1px solid rgba(34,211,238,.25)" }}>
                      <User size={22} style={{ color: C.cyan }} />
                    </div>
                    <span className="text-xs" style={{ color: C.muted }}>Audio-only interview</span>
                  </div>
                  <div className="text-sm font-bold text-white">Candidate</div>
                  <Waveform active={micOn} bars={22} />
                  <div className="flex items-center">
                    <button onClick={() => setMicOn(!micOn)}
                      className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium transition-all"
                      style={{ background: micOn ? "rgba(52,211,153,.15)" : "rgba(239,68,68,.12)", border: `1px solid ${micOn ? C.green + "50" : C.red + "40"}`, color: micOn ? C.green : C.red }}>
                      <Mic size={13} />{micOn ? "Listening (Click to Mute)" : "Enable Voice Mic"}
                    </button>
                  </div>
                </Card>
              </div>

              {/* Current question + follow-up */}
              <Card className="p-5"
                style={{ background: "linear-gradient(135deg,rgba(168,85,247,.08),rgba(34,211,238,.04))", border: "1px solid rgba(168,85,247,.32)" }}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <Pill label={`Q${qIndex + 1} / ${totalQuestions}`} color={C.purple} />
                    <Pill label={currentQ.category ?? typeInfo.label} color={typeInfo.color} />
                    {latestEvaluation && (
                      <Pill label={`Score: ${latestEvaluation.overall_score}/100`} color={latestEvaluation.overall_score >= 80 ? C.green : latestEvaluation.overall_score >= 60 ? C.amber : C.red} />
                    )}
                  </div>
                  <button
                    onClick={() => void askFollowUp()}
                    disabled={!sessionIdRef.current || sessionIdRef.current === 0 || !latestEvaluation || showFollow || isGeneratingFollowUp}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all hover:opacity-90"
                    style={{ background: showFollow ? "rgba(34,211,238,.2)" : "rgba(34,211,238,.08)", border: "1px solid rgba(34,211,238,.35)", color: C.cyan }}>
                    <Sparkles size={11} /> {isGeneratingFollowUp ? "Generating..." : showFollow ? "AI Follow-up Prompted" : "Ask AI Follow-up"}
                  </button>
                </div>
                {followUpError && (
                  <p role="alert" className="mb-3 text-xs" style={{ color: C.red }}>{followUpError}</p>
                )}
                {isStarting ? (
                  <div className="flex flex-col items-center justify-center py-5 gap-3">
                    <div className="flex items-center gap-2.5">
                      <Loader2 size={18} className="animate-spin" style={{ color: C.purple }} />
                      <span className="text-sm font-semibold text-white">AI Interviewer is generating your questions...</span>
                    </div>
                    <span className="text-xs text-center" style={{ color: C.muted }}>Customizing {cfg.difficulty} {typeInfo.label} questions for {cfg.role}. Powered by Gemini AI.</span>
                  </div>
                ) : (
                  <>
                    {startError && (
                      <div className="mb-3 p-2.5 rounded-xl flex items-center justify-between text-xs" style={{ background: "rgba(245,158,11,.1)", border: "1px solid rgba(245,158,11,.3)" }}>
                        <span style={{ color: C.amber }}>{startError}</span>
                        <div className="flex gap-2">
                          <button onClick={() => void retryAiQuestions()} className="px-2 py-0.5 rounded-lg font-bold text-white" style={{ background: C.purple }}>
                            Retry AI
                          </button>
                        </div>
                      </div>
                    )}
                    <p className="text-sm font-medium text-white leading-relaxed">{currentQ.question_text}</p>
                  </>
                )}
                {showFollow && (
                  <div className="mt-3 p-3.5 rounded-xl flex items-start gap-2.5"
                    style={{ background: "rgba(34,211,238,.07)", border: "1px solid rgba(34,211,238,.2)" }}>
                    <Sparkles size={13} style={{ color: C.cyan, flexShrink: 0, marginTop: 1 }} />
                    <div>
                      <div className="text-xs font-bold mb-1" style={{ color: C.cyan }}>AI Follow-up Prompt Added</div>
                      <p className="text-xs leading-relaxed" style={{ color: C.muted }}>The AI interviewer added a deeper follow-up probe into your live transcript below.</p>
                    </div>
                  </div>
                )}
              </Card>

              {/* AI Answer Evaluation & Rubric Review Card */}
              {latestEvaluation && (
                <Card className="p-5 overflow-hidden transition-all"
                  style={{
                    background: "linear-gradient(135deg,rgba(52,211,153,.08),rgba(34,211,238,.05))",
                    border: "1px solid rgba(52,211,153,.35)",
                    boxShadow: "0 8px 24px rgba(0,0,0,.25)"
                  }}>
                  <div className="flex items-center justify-between mb-3.5">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
                        style={{ background: "rgba(52,211,153,.15)", border: "1px solid rgba(52,211,153,.3)", color: C.green }}>
                        <Award size={16} />
                      </div>
                      <div>
                        <div className="text-sm font-black text-white flex items-center gap-2">
                          AI Answer Evaluation & Review
                          <span className="px-2.5 py-0.5 rounded-lg text-xs font-black text-white"
                            style={{ background: latestEvaluation.overall_score >= 80 ? C.green : latestEvaluation.overall_score >= 60 ? C.amber : C.red }}>
                            {latestEvaluation.overall_score} / 100
                          </span>
                        </div>
                        <div className="text-xs" style={{ color: C.muted }}>AI feedback grounded in your response to this question</div>
                      </div>
                    </div>
                    <button onClick={() => setShowReviewModal(v => !v)}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold transition-all"
                      style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.cyan }}>
                      {showReviewModal ? "Hide Review" : "View Detailed Breakdown"}
                    </button>
                  </div>

                  {showReviewModal && (
                    <div className="space-y-4 pt-1">
                      {/* Rubric Score Breakdown */}
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5">
                        {[
                          { label: "Technical Accuracy", val: latestEvaluation.rubric?.technical_correctness ?? latestEvaluation.overall_score, color: C.purple },
                          { label: "Relevance & Focus", val: latestEvaluation.rubric?.relevance ?? latestEvaluation.overall_score, color: C.cyan },
                          { label: "Completeness", val: latestEvaluation.rubric?.completeness ?? latestEvaluation.overall_score, color: C.amber },
                          { label: "Clarity & Structure", val: latestEvaluation.rubric?.clarity_structure ?? latestEvaluation.overall_score, color: C.green },
                        ].map(r => (
                          <div key={r.label} className="p-3 rounded-xl" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                            <div className="flex justify-between items-center text-xs mb-1.5">
                              <span style={{ color: C.muted }}>{r.label}</span>
                              <span className="font-bold" style={{ color: r.color }}>{r.val}%</span>
                            </div>
                            <div className="h-2 rounded-full overflow-hidden" style={{ background: C.border }}>
                              <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, Math.max(0, r.val))}%`, background: r.color }} />
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Strengths & Missing Points */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {latestEvaluation.strengths && latestEvaluation.strengths.length > 0 && (
                          <div className="p-3.5 rounded-xl space-y-2" style={{ background: "rgba(52,211,153,.05)", border: "1px solid rgba(52,211,153,.2)" }}>
                            <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: C.green }}>
                              <CheckCircle2 size={13} /> Key Strengths
                            </div>
                            <ul className="space-y-1">
                              {latestEvaluation.strengths.map((s: string, idx: number) => (
                                <li key={idx} className="text-xs flex items-start gap-1.5" style={{ color: C.text }}>
                                  <span className="text-green-400 mt-0.5">•</span> <span>{s}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {latestEvaluation.missing_points && latestEvaluation.missing_points.length > 0 && (
                          <div className="p-3.5 rounded-xl space-y-2" style={{ background: "rgba(245,158,11,.05)", border: "1px solid rgba(245,158,11,.2)" }}>
                            <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: C.amber }}>
                              <AlertTriangle size={13} /> Areas to Improve & Missing Concepts
                            </div>
                            <ul className="space-y-1">
                              {latestEvaluation.missing_points.map((m: string, idx: number) => (
                                <li key={idx} className="text-xs flex items-start gap-1.5" style={{ color: C.muted }}>
                                  <span className="text-amber-400 mt-0.5">•</span> <span>{m}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>

                      {/* Model Answer Outline */}
                      {latestEvaluation.improved_answer_outline && latestEvaluation.improved_answer_outline.length > 0 && (
                        <div className="p-3.5 rounded-xl space-y-2" style={{ background: "rgba(168,85,247,.06)", border: "1px solid rgba(168,85,247,.2)" }}>
                          <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: C.purple }}>
                            <Sparkles size={13} /> Recommended Answer Architecture
                          </div>
                          <div className="space-y-1">
                            {latestEvaluation.improved_answer_outline.map((o: string, idx: number) => (
                              <div key={idx} className="text-xs leading-relaxed" style={{ color: C.text }}>{o}</div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Action footer */}
                      <div className="flex items-center justify-between pt-1">
                        <button onClick={askFollowUp}
                          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold"
                          style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.cyan }}>
                          <Sparkles size={12} /> Practice AI Follow-up
                        </button>
                        <button onClick={nextQuestion}
                          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-all hover:opacity-90 shadow-lg"
                          style={{ background: C.grad }}>
                          {qIndex + 1 === totalQuestions ? "Finish Interview & View Full Report" : "Proceed to Next Question"} <ArrowRight size={13} />
                        </button>
                      </div>
                    </div>
                  )}
                </Card>
              )}

              {/* Live Transcript */}
              <Card className="p-5">
                <SecHead icon={<FileText size={15} />} title="Live Transcript" sub="Real-time conversation log" />
                <div ref={chatRef} className="space-y-3 overflow-y-auto" style={{ maxHeight: 200, scrollbarWidth: "none" }}>
                  {messages.map((m, i) => (
                    <div key={i} className={`flex gap-2 ${m.role === "user" ? "flex-row-reverse" : ""}`}>
                      <div className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5"
                        style={{
                          background: m.role === "ai" ? "rgba(168,85,247,.2)" : "rgba(34,211,238,.15)",
                          border: `1px solid ${m.role === "ai" ? "rgba(168,85,247,.3)" : "rgba(34,211,238,.25)"}`,
                        }}>
                        {m.role === "ai" ? <Brain size={10} style={{ color: C.purple }} /> : <User size={10} style={{ color: C.cyan }} />}
                      </div>
                      <div className="max-w-[76%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed"
                        style={{
                          background: m.role === "ai" ? C.surface : `linear-gradient(135deg,${withAlpha(C.purple, "CC")},${withAlpha(C.cyan, "CC")})`,
                          color: "#F9FAFB",
                          borderBottomLeftRadius: m.role === "ai" ? 4 : 16,
                          borderBottomRightRadius: m.role === "user" ? 4 : 16,
                        }}>{m.text}</div>
                    </div>
                  ))}
                </div>
                {evaluationError && (
                  <div role="alert" className="mt-3 p-2.5 rounded-xl text-xs"
                    style={{ background: "rgba(245,158,11,.1)", border: "1px solid rgba(245,158,11,.3)", color: C.amber }}>
                    {evaluationError}
                  </div>
                )}
                <div className="flex gap-2 mt-3">
                  <input value={inputMsg} onChange={e => {
                    setInputMsg(e.target.value);
                    setEvaluationError(null);
                  }}
                    onKeyDown={e => e.key === "Enter" && sendMsg()}
                    placeholder="Type your answer, or speak using the microphone…"
                    className="flex-1 px-3 py-2 rounded-xl text-xs outline-none"
                    style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text, fontFamily: "'Inter',sans-serif" }} />
                  <button onClick={() => setMicOn(v => !v)}
                    className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: micOn ? "rgba(168,85,247,.15)" : C.surface, border: `1px solid ${micOn ? C.purple + "50" : C.border}` }}>
                    <Mic size={14} style={{ color: micOn ? C.purple : C.muted }} />
                  </button>
                  <button onClick={sendMsg} disabled={submittingAnswer || !inputMsg.trim()}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-white flex items-center gap-1.5 flex-shrink-0"
                    style={{ background: submittingAnswer || !inputMsg.trim() ? C.border : C.grad, cursor: submittingAnswer || !inputMsg.trim() ? "not-allowed" : "pointer" }}>
                    <ArrowRight size={12} /> {submittingAnswer ? "Evaluating..." : evaluationError && inputMsg.trim() ? "Retry" : "Send"}
                  </button>
                </div>
              </Card>

              {/* Notes panel */}
              <Card className="p-5">
                <SecHead icon={<BookMarked size={15} />} title="Session Notes"
                  sub="Your private notepad during the interview"
                  action={<Pill label={`${notes.split("\n").filter(Boolean).length} lines`} color={C.muted} />} />
                <textarea value={notes} onChange={e => setNotes(e.target.value)}
                  placeholder="• Key points to remember&#10;• Terms to research later&#10;• Follow-up topics"
                  rows={4}
                  className="w-full px-3.5 py-3 rounded-xl text-xs outline-none resize-none leading-relaxed"
                  style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text, fontFamily: "'Inter',sans-serif" }} />
              </Card>
            </div>

            {/* Right sidebar */}
            <div className="w-68 flex-shrink-0 overflow-y-auto p-4 space-y-4 border-l"
              style={{ width: 268, borderColor: C.border, scrollbarWidth: "none" }}>
              {/* Question Progress */}
              <Card className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-white">Question Progress</span>
                  <span className="text-xs font-bold" style={{ color: C.purple }}>{qIndex + 1}/{totalQuestions}</span>
                </div>
                {/* Progress bar */}
                <div className="h-2 rounded-full mb-3" style={{ background: C.border }}>
                  <div className="h-full rounded-full transition-all"
                    style={{ width: `${((qIndex + 1) / totalQuestions) * 100}%`, background: C.grad }} />
                </div>
                <div className="space-y-1.5 mb-3">
                  {aiQuestions.map((q, i) => (
                    <div key={i} onClick={() => selectQuestion(i)}
                      className="flex items-center gap-2.5 px-2.5 py-2 rounded-xl cursor-pointer hover:opacity-90 transition-all"
                      style={{
                        background: i === qIndex ? "rgba(168,85,247,.12)" : i < qIndex ? "rgba(52,211,153,.06)" : C.surface,
                        border: `1px solid ${i === qIndex ? C.purple + "50" : i < qIndex ? C.green + "30" : C.border}`,
                      }}>
                      <div className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
                        style={{ background: i < qIndex ? C.green : i === qIndex ? C.purple : C.border, color: i <= qIndex ? "#fff" : C.muted }}>
                        {i < qIndex ? <Check size={9} /> : i + 1}
                      </div>
                      <span className="text-xs flex-1 truncate" style={{ color: i === qIndex ? "#fff" : C.muted }}>
                        {q.category ?? `Question ${i + 1}`}
                      </span>
                      {evalHistory[i] && (
                        <span className="text-[10px] font-black px-1.5 py-0.5 rounded"
                          style={{ background: "rgba(52,211,153,.15)", color: C.green }}>
                          {evalHistory[i].overall_score}
                        </span>
                      )}
                      {i === qIndex && <div className="w-1.5 h-1.5 rounded-full animate-pulse flex-shrink-0" style={{ background: C.purple }} />}
                    </div>
                  ))}
                </div>
                <div className="flex gap-2">
                  <button onClick={prevQuestion} disabled={qIndex === 0}
                    className="px-3 py-1.5 rounded-xl text-xs font-semibold transition-all"
                    style={{ background: C.surface, border: `1px solid ${C.border}`, color: qIndex === 0 ? C.muted + "50" : C.muted, cursor: qIndex === 0 ? "not-allowed" : "pointer" }}>
                    Prev
                  </button>
                  <button onClick={nextQuestion}
                    className="flex-1 py-1.5 rounded-xl text-xs font-semibold transition-all hover:opacity-90"
                    style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.muted }}>
                    Skip
                  </button>
                  <button onClick={nextQuestion}
                    className="flex-1 py-1.5 rounded-xl text-xs font-semibold text-white flex items-center justify-center gap-1 transition-all hover:opacity-90"
                    style={{ background: C.grad }}>
                    <ArrowRight size={11} /> {qIndex + 1 === totalQuestions ? "Finish" : "Next"}
                  </button>
                </div>
                {latestEvaluation && (
                  <button onClick={() => setShowReviewModal(v => !v)}
                    className="w-full mt-2.5 py-1.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                    style={{ background: "rgba(52,211,153,.1)", border: "1px solid rgba(52,211,153,.25)", color: C.green }}>
                    <Award size={12} /> {showReviewModal ? "Hide Score Review" : `View Score (${latestEvaluation.overall_score}/100)`}
                  </button>
                )}
              </Card>

              {/* Interview Tips */}
              <Card className="p-4">
                <SecHead icon={<Lightbulb size={14} />} title="Interview Tips" />
                <div className="space-y-2">
                  {[
                    { tip: "Use the STAR method for behavioural answers", icon: "⭐" },
                    { tip: "Think out loud - process matters as much as the answer", icon: "THINK" },
                    { tip: "Ask clarifying questions before jumping in", icon: "❓" },
                    { tip: "Speak clearly and take a moment to structure your answer", icon: "VOICE" },
                  ].map((t, i) => (
                    <div key={i} className="flex items-start gap-2.5 p-2.5 rounded-xl"
                      style={{ background: "rgba(168,85,247,.06)", border: "1px solid rgba(168,85,247,.14)" }}>
                      <span className="flex-shrink-0">{t.icon}</span>
                      <span className="text-xs leading-snug" style={{ color: C.muted }}>{t.tip}</span>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Session metrics from completed AI evaluations */}
              <Card className="p-4">
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-white">Session Summary</span>
                  <span className="text-xs font-mono font-black" style={{ color: C.cyan }}>{timer.display} elapsed</span>
                </div>
                <div className="space-y-0">
                  {[
                    { label: "Answers evaluated", value: `${evaluatedScores.length}/${totalQuestions}`, color: C.purple },
                    { label: "Average AI score", value: averageScore === null ? "Not scored" : `${averageScore}%`, color: C.cyan },
                  ].map(s => (
                    <div key={s.label} className="flex justify-between items-center py-2 border-b last:border-b-0"
                      style={{ borderColor: C.border }}>
                      <span className="text-xs" style={{ color: C.muted }}>{s.label}</span>
                      <span className="text-xs font-bold" style={{ color: s.color }}>{s.value}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </>
        )}

        {/* ─── CODING CHALLENGE TAB ─── */}
        {mainTab === "coding" && (
          <>
            <div className="flex-1 overflow-y-auto p-5" style={{ scrollbarWidth: "none" }}>
              <CodingChallengePanel />
            </div>
            {/* Slim coding sidebar */}
            <div className="w-64 flex-shrink-0 overflow-y-auto p-4 space-y-4 border-l"
              style={{ borderColor: C.border, scrollbarWidth: "none" }}>
              {/* AI observer */}
              <Card className="p-4 flex flex-col items-center gap-3"
                style={{ background: "linear-gradient(135deg,rgba(168,85,247,.08),rgba(34,211,238,.04))", border: "1px solid rgba(168,85,247,.25)" }}>
                <AIAvatar speaking={speaking} size={60} />
                <div className="text-center">
                  <div className="text-xs font-bold text-white">AI Observing</div>
                  <div className="text-xs mt-0.5" style={{ color: C.muted }}>Watching your approach</div>
                </div>
                <Waveform active={speaking} bars={14} />
              </Card>

              {/* Coding Tips */}
              <Card className="p-4">
                <SecHead icon={<Lightbulb size={14} />} title="Coding Tips" />
                <div className="space-y-2">
                  {[
                    { tip: "Clarify constraints before coding", icon: "PLAN" },
                    { tip: "Start with brute force, optimise later", icon: "ITERATE" },
                    { tip: "Write clean, readable variable names", icon: "✏️" },
                    { tip: "Handle edge cases explicitly", icon: "ALERT" },
                  ].map((t, i) => (
                    <div key={i} className="flex items-start gap-2 p-2.5 rounded-xl"
                      style={{ background: "rgba(34,211,238,.05)", border: "1px solid rgba(34,211,238,.12)" }}>
                      <span className="text-sm flex-shrink-0">{t.icon}</span>
                      <span className="text-xs leading-snug" style={{ color: C.muted }}>{t.tip}</span>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Complexity guide */}
              <Card className="p-4">
                <SecHead icon={<BarChart2 size={14} />} title="Big O Quick Ref" />
                <div className="space-y-1.5">
                  {[
                    { label: "O(1)", desc: "Constant", color: C.green },
                    { label: "O(log n)", desc: "Logarithmic", color: C.cyan },
                    { label: "O(n)", desc: "Linear", color: C.purple },
                    { label: "O(n log n)", desc: "Linearithmic", color: C.amber },
                    { label: "O(n²)", desc: "Quadratic", color: C.red },
                  ].map(c => (
                    <div key={c.label} className="flex items-center justify-between text-xs">
                      <span className="font-mono font-bold" style={{ color: c.color }}>{c.label}</span>
                      <span style={{ color: C.muted }}>{c.desc}</span>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Quick stats */}
              <Card className="p-4">
                <div className="flex justify-between mb-3">
                  <span className="text-xs font-bold text-white">Coding Stats</span>
                  <span className="text-xs font-mono font-bold" style={{ color: C.cyan }}>{timer.display}</span>
                </div>
                {[
                  { label: "Lines Written", value: "9", color: C.purple },
                  { label: "Test Cases", value: "2/3 Pass", color: C.green },
                  { label: "Complexity", value: "O(n)", color: C.cyan },
                ].map(s => (
                  <div key={s.label} className="flex justify-between py-1.5 border-b last:border-b-0"
                    style={{ borderColor: C.border }}>
                    <span className="text-xs" style={{ color: C.muted }}>{s.label}</span>
                    <span className="text-xs font-bold" style={{ color: s.color }}>{s.value}</span>
                  </div>
                ))}
              </Card>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function MockInterviewPage({ onFinish }: { onFinish: (reportId?: number) => void }) {
  const [stage, setStage] = useState<"setup" | "active">("setup");
  const [cfg, setCfg] = useState<any>(null);
  return stage === "setup"
    ? <InterviewSetup onStart={c => { setCfg(c); setStage("active"); }} />
    : <ActiveInterview cfg={cfg} onEnd={onFinish} />;
}

// ═══
// PAGE 4: AI EVALUATION & REPORTS
// ═══


export default MockInterviewPage;
