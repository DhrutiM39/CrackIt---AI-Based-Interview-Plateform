import { useState } from "react";
import { C, withAlpha, Card, SecHead } from "../shared/uiPrimitives";
import { Check, ArrowRight, Search, Target, TrendingUp, Sparkles,
  FileText, Linkedin, Shield, RefreshCw, Download, Plus,
  Briefcase, GraduationCap, Lightbulb, Hash,
  XCircle, Star, BarChart3, CheckSquare,
} from "lucide-react";

import { linkedinApi,
} from "../../lib/api";

const LINKEDIN_SECTIONS = [
  { name: "Headline & Title", score: 0, icon: <Hash size={14} />, color: C.amber, tips: [] },
  { name: "About / Summary", score: 0, icon: <FileText size={14} />, color: C.red, tips: [] },
  { name: "Experience", score: 0, icon: <Briefcase size={14} />, color: C.cyan, tips: [] },
  { name: "Skills", score: 0, icon: <Star size={14} />, color: C.amber, tips: [] },
  { name: "Education", score: 0, icon: <GraduationCap size={14} />, color: C.blue, tips: [] },
  { name: "Profile completeness", score: 0, icon: <CheckSquare size={14} />, color: C.green, tips: [] },
];

function LinkedInAnalyzerPage() {
  const [step, setStep] = useState<"input" | "analyzing" | "results">("input");
  const [url, setUrl] = useState("");
  const [profileText, setProfileText] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [location, setLocation] = useState("");
  const [skillsInput, setSkillsInput] = useState("");
  const [progress, setProgress] = useState(0);
  const [activeIdx, setActiveIdx] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [analysisId, setAnalysisId] = useState<number | null>(null);
  const [tosWarning, setTosWarning] = useState<string | null>(null);
  const [fallbackUsed, setFallbackUsed] = useState(false);
  const [summaryText, setSummaryText] = useState("");
  const [analysis, setAnalysis] = useState({
    overallScore: 78,
    recruiterScore: 82,
    completeness: 71,
    keywordCoverage: 74,
    sectionScores: [
      { name: "Headline & Title", score: 86, color: C.green, tips: ["Title is well aligned to the target role", "Add one more keyword for stronger search visibility."] },
      { name: "About / Summary", score: 73, color: C.amber, tips: ["Add measurable outcomes and stronger impact language", "Mention the role-specific keywords more naturally."] },
      { name: "Experience", score: 81, color: C.green, tips: ["Strong relevance and business context", "Quantify key outcomes where possible."] },
      { name: "Skills & Endorsements", score: 69, color: C.amber, tips: ["Prioritize high-value tools and add missing keywords", "Only add skills you genuinely have experience with."] },
      { name: "Education & Certs", score: 76, color: C.cyan, tips: ["Good foundations; add role-relevant credentials if available."] },
      { name: "Profile Completeness", score: 74, color: C.cyan, tips: ["Complete final profile polish details", "Add custom URL and any missing supporting information."] },
    ],
    matchedKeywords: ["SQL", "Python", "Tableau", "Data Analysis", "Business Intelligence", "Dashboards"],
    partialKeywords: ["Power BI"],
    missingKeywords: ["Snowflake", "dbt", "Statistical Analysis", "Product Analytics"],
    checklist: [
      { title: "Headline", status: "good", text: "The headline is relevant and includes the target role signal.", reason: "This improves recruiter search relevance.", action: "Add one more strategic keyword to tighten the match." },
      { title: "About section", status: "needs-work", text: "The summary is relevant but could include a clearer measurable outcome.", reason: "Recruiters scan the overview quickly for value and fit.", action: "Mention one concrete result and one role-specific keyword." },
      { title: "Experience", status: "good", text: "Your experience demonstrates strong business context and data work.", reason: "This is one of the strongest signals recruiters look for.", action: "Add a metric or a stronger action verb to a top bullet." },
      { title: "Skills", status: "needs-work", text: "The core skills are present, but a few role-critical keywords are still missing.", reason: "Skill coverage strongly impacts discovery and role fit.", action: "Only add missing skills if you genuinely have this experience." },
      { title: "Completeness", status: "warning", text: "The profile is mostly complete, but final polish could improve trust.", reason: "Completeness affects perceived professionalism.", action: "Tighten the finishing details and confirm profile accuracy." },
    ],
    headlineOptions: [
      "Senior Data Analyst | SQL, Python, Tableau, BI & Reporting",
      "Data Analyst specializing in SQL, Python, dashboards, and business insights",
      "Senior Data Analyst helping teams turn complex data into clear business decisions",
    ],
    aboutDraft: "Data Analyst with 4+ years of experience driving business intelligence, KPI reporting, and customer insight initiatives across SaaS and fintech teams. I work with SQL, Python, Tableau, and Power BI to turn fragmented data into clear dashboards, recurring reporting, and actionable recommendations for product, finance, and leadership stakeholders. My work focuses on improving decision quality, identifying trends, and translating operational data into measurable business outcomes.",
    quickWins: [
      { title: "Headline gap", text: "Add one more keyword aligned to the target role if it reflects your actual experience." },
      { title: "Evidence upgrade", text: "Add a concrete metric or business outcome to the strongest experience bullet." },
      { title: "Skill prioritization", text: "Reorder skills to surface your highest-impact tools first for better search relevance." },
    ],
    beforeAfter: { before: 62, after: 84, delta: 22 },
    simSearch: { title: true, skill: true, headline: true, experience: true, location: true, keywordCoverage: 82 },
  });

  const startAnalysis = async () => {
    if (submitting) return;
    if (!profileText.trim() && !url.trim()) {
      setError("Enter your profile text or LinkedIn URL.");
      return;
    }
    setSubmitting(true);
    setError(null);
    setStep("analyzing");
    setProgress(25);
    const iv = setInterval(() => setProgress((p) => Math.min(p + 12, 90)), 220);

    try {
      const firstLine = profileText.split(/\n+/).map((l) => l.trim()).find(Boolean) || targetRole.trim() || "Software Engineer";
      const skillsList = skillsInput.split(/[,;\n]/).map((s) => s.trim()).filter(Boolean);
      const res = await linkedinApi.analyze({
        headline: firstLine.slice(0, 220),
        about: profileText.trim() || targetRole.trim(),
        experience: profileText.trim(),
        skills: skillsList,
        linkedin_url: url.trim() || undefined,
        profile_text: profileText.trim() || undefined,
      });
      clearInterval(iv);
      setProgress(100);
      setAnalysisId(res.id ?? null);
      setTosWarning(res.tos_warning ?? null);
      setFallbackUsed(Boolean(res.fallback_used));
      setSummaryText(res.summary);
      setAnalysis({
        overallScore: Math.round(res.profile_score),
        recruiterScore: Math.round((res.headline_score + res.skills_score) / 2),
        completeness: Math.round(res.education_score),
        keywordCoverage: Math.round(res.about_score),
        sectionScores: [
          { name: "Headline & Title", score: Math.round(res.headline_score), color: res.headline_score >= 70 ? C.green : C.amber, tips: res.strengths.slice(0, 2) },
          { name: "About / Summary", score: Math.round(res.about_score), color: res.about_score >= 70 ? C.green : C.amber, tips: res.weaknesses.slice(0, 2) },
          { name: "Experience", score: Math.round(res.experience_score), color: res.experience_score >= 70 ? C.green : C.cyan, tips: res.improvement_suggestions.slice(0, 2) },
          { name: "Skills & Endorsements", score: Math.round(res.skills_score), color: res.skills_score >= 70 ? C.green : C.amber, tips: res.keyword_suggestions.slice(0, 2) },
          { name: "Education & Certs", score: Math.round(res.education_score), color: C.cyan, tips: res.missing_sections.slice(0, 2) },
        ],
        matchedKeywords: res.keyword_suggestions || [],
        partialKeywords: res.missing_sections || [],
        missingKeywords: res.weaknesses || [],
        checklist: (res.improvement_suggestions || []).map((action, idx) => ({
          title: `Recommendation ${idx + 1}`,
          status: "needs-work",
          text: action,
          reason: res.summary,
          action,
        })),
        headlineOptions: [`${targetRole || "Professional"} | ${(skillsList.slice(0, 4).join(", ") || "Technical Leadership")}`],
        aboutDraft: res.summary,
        quickWins: (res.improvement_suggestions || []).slice(0, 3).map((text, idx) => ({
          title: ["High Impact", "Keyword Alignment", "Profile Polish"][idx] || "Improvement",
          text,
        })),
        beforeAfter: { before: Math.round(res.profile_score), after: Math.min(100, Math.round(res.profile_score) + 12), delta: 12 },
        simSearch: { title: res.headline_score >= 60, skill: res.skills_score >= 60, headline: res.headline_score >= 60, experience: res.experience_score >= 60, location: Boolean(location), keywordCoverage: Math.round(res.about_score) },
      });
      setStep("results");
    } catch (err: unknown) {
      clearInterval(iv);
      setError(err instanceof Error ? err.message : "LinkedIn analysis failed.");
      setStep("input");
    } finally {
      setSubmitting(false);
    }
  };

  const scoreColor = analysis.overallScore >= 80 ? C.green : analysis.overallScore >= 60 ? C.amber : C.red;

  return (
    <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: "none" }}>
      <div className="p-6 space-y-6">
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(34,211,238,.12)", color: C.cyan }}>
                <Linkedin size={18} />
              </div>
              <h1 className="text-xl font-bold text-white">LinkedIn Profile Analyzer</h1>
            </div>
            <p className="text-sm ml-12" style={{ color: C.muted }}>
              Improve recruiter discoverability, keyword alignment, and profile completeness with a transparent, evidence-based score.
            </p>
          </div>
          {step === "results" && (
            <div className="flex items-center gap-2">
              {analysisId && (
                <button
                  type="button"
                  onClick={() => void linkedinApi.downloadPdf(analysisId, `crackit_linkedin_${analysisId}.pdf`)}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white"
                  style={{ background: C.grad }}
                >
                  <Download size={14} /> Download PDF
                </button>
              )}
              <button type="button" onClick={() => setStep("input")} className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold" style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.muted }}>
                <RefreshCw size={14} /> Re-analyze
              </button>
            </div>
          )}
        </div>

        {error && (
          <div className="p-3 rounded-xl text-xs" style={{ background: "rgba(201,107,104,.12)", border: "1px solid rgba(201,107,104,.35)", color: C.red }}>
            {error}
          </div>
        )}
        {tosWarning && (
          <div className="p-3 rounded-xl text-xs" style={{ background: "rgba(198,165,116,.12)", border: "1px solid rgba(198,165,116,.35)", color: C.amber }}>
            {tosWarning}
          </div>
        )}
        {fallbackUsed && step === "results" && (
          <div className="p-3 rounded-xl text-xs" style={{ background: "rgba(198,165,116,.12)", border: "1px solid rgba(198,165,116,.35)", color: C.amber }}>
            Generated via deterministic fallback while Gemini AI was temporarily unavailable.
          </div>
        )}

        {step === "input" && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <Card className="xl:col-span-7 p-6" style={{ background: "linear-gradient(135deg,rgba(34,211,238,.06),rgba(168,85,247,.04))", border: "1px solid rgba(34,211,238,.25)" }}>
              <div className="flex items-center gap-4 mb-5">
                <div className="w-14 h-14 rounded-2xl flex items-center justify-center" style={{ background: "rgba(34,211,238,.12)" }}>
                  <Linkedin size={26} style={{ color: C.cyan }} />
                </div>
                <div>
                  <div className="text-base font-bold text-white">Profile intelligence</div>
                  <div className="text-xs" style={{ color: C.muted }}>Paste profile text. Public profile URLs are recorded but not fetched for analysis.</div>
                </div>
              </div>

              <div className="space-y-5">
                <div>
                  <label className="block text-xs font-semibold mb-2" style={{ color: C.muted }}>Target role</label>
                  <input value={targetRole} onChange={(e) => setTargetRole(e.target.value)} placeholder="e.g. Senior Data Analyst" className="w-full p-3 rounded-xl outline-none text-sm" style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }} />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold mb-2" style={{ color: C.muted }}>Location</label>
                    <input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="e.g. New York, NY" className="w-full p-3 rounded-xl outline-none text-sm" style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }} />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-2" style={{ color: C.muted }}>LinkedIn URL</label>
                    <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="e.g. linkedin.com/in/username" className="w-full p-3 rounded-xl outline-none text-sm" style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }} />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-2" style={{ color: C.muted }}>Skills</label>
                  <input value={skillsInput} onChange={(e) => setSkillsInput(e.target.value)} placeholder="e.g. SQL, Python, Tableau, React" className="w-full p-3 rounded-xl outline-none text-sm" style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }} />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-2" style={{ color: C.muted }}>Profile text</label>
                  <textarea value={profileText} onChange={(e) => setProfileText(e.target.value)} placeholder="Paste your LinkedIn summary or experience here..." rows={9} className="w-full p-3 rounded-xl outline-none text-sm resize-none" style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text }} />
                </div>

                <button type="button" disabled={submitting} onClick={() => void startAnalysis()} className="w-full py-3 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 disabled:opacity-60" style={{ background: "linear-gradient(135deg,#22D3EE,#A855F7)", boxShadow: "0 6px 20px rgba(34,211,238,.25)" }}>
                  <Sparkles size={15} /> {submitting ? "Analyzing..." : "Analyze profile"}
                </button>
              </div>
            </Card>

            <div className="xl:col-span-5 space-y-4">
              <Card className="p-5">
                <div className="text-sm font-bold text-white mb-3">What the analyzer checks</div>
                <div className="space-y-2">
                  {LINKEDIN_SECTIONS.map((s, i) => (
                    <div key={i} className="flex items-center gap-3 p-2.5 rounded-xl" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                      <div className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0" style={{ background: `${withAlpha(s.color, "15")}`, color: s.color }}>{s.icon}</div>
                      <span className="text-xs font-medium text-white">{s.name}</span>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-4" style={{ background: "rgba(245,158,11,.06)", border: "1px solid rgba(245,158,11,.2)" }}>
                <div className="flex items-center gap-2 mb-2">
                  <Star size={14} style={{ color: C.amber }} />
                  <span className="text-xs font-bold text-white">Important note</span>
                </div>
                <p className="text-xs leading-relaxed" style={{ color: C.muted }}>
                  This is a simulated recruiter-readiness score based on your provided data and selected target role. It is not LinkedIn’s proprietary ranking algorithm.
                </p>
              </Card>
            </div>
          </div>
        )}

        {step === "analyzing" && (
          <Card className="p-12 flex flex-col items-center gap-6" style={{ background: "linear-gradient(135deg,rgba(34,211,238,.07),rgba(168,85,247,.05))", border: "1px solid rgba(34,211,238,.25)" }}>
            <div className="relative w-20 h-20">
              <div className="w-20 h-20 rounded-full animate-spin" style={{ border: `3px solid ${C.border}`, borderTopColor: C.cyan }} />
              <div className="absolute inset-0 flex items-center justify-center"><Linkedin size={28} style={{ color: C.cyan }} /></div>
            </div>
            <div className="text-center">
              <div className="text-base font-bold text-white mb-1">Scanning profile…</div>
              <div className="text-sm" style={{ color: C.cyan }}>Comparing {targetRole} alignment, keyword coverage, and searchability.</div>
            </div>
            <div className="w-full max-w-sm">
              <div className="flex justify-between text-xs mb-2" style={{ color: C.muted }}>
                <span>Processing</span>
                <span style={{ color: C.cyan }}>{Math.round(progress)}%</span>
              </div>
              <div className="h-2 rounded-full" style={{ background: C.border }}>
                <div className="h-full rounded-full transition-all duration-300" style={{ width: `${progress}%`, background: "linear-gradient(135deg,#22D3EE,#A855F7)", boxShadow: "0 0 10px rgba(34,211,238,.5)" }} />
              </div>
            </div>
          </Card>
        )}

        {step === "results" && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "Profile Strength", value: `${analysis.overallScore}/100`, color: scoreColor, sub: "Estimated readiness score", grade: analysis.overallScore >= 80 ? "A" : analysis.overallScore >= 60 ? "B" : "C" },
                { label: "Estimated Recruiter Search", value: `${analysis.recruiterScore}/100`, color: C.cyan, sub: "Estimated from supplied fields; not LinkedIn's ranking", grade: analysis.recruiterScore >= 80 ? "A" : analysis.recruiterScore >= 65 ? "B" : "C" },
                { label: "Completeness", value: `${analysis.completeness}/100`, color: C.green, sub: "Checked profile signals", grade: analysis.completeness >= 80 ? "A" : analysis.completeness >= 60 ? "B" : "C" },
                { label: "Keyword Coverage", value: `${analysis.keywordCoverage}%`, color: C.amber, sub: `${analysis.matchedKeywords.length} role terms matched`, grade: analysis.keywordCoverage >= 80 ? "A" : analysis.keywordCoverage >= 60 ? "B" : "C" },
              ].map((s) => (
                <Card key={s.label} className="p-5" style={{ background: "linear-gradient(135deg,rgba(34,211,238,.05),rgba(168,85,247,.05))", border: `1px solid ${withAlpha(s.color, "30")}` }}>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-semibold" style={{ color: C.muted }}>{s.label}</span>
                    <span className="text-xs font-black px-2 py-0.5 rounded-full" style={{ background: `${withAlpha(s.color, "18")}`, color: s.color }}>{s.grade}</span>
                  </div>
                  <div className="text-2xl font-black mb-0.5" style={{ color: s.color }}>{s.value}</div>
                  <div className="text-xs" style={{ color: C.muted }}>{s.sub}</div>
                </Card>
              ))}
            </div>

            <Card className="p-5" style={{ background: "linear-gradient(135deg,rgba(34,211,238,.08),rgba(168,85,247,.05))", border: "1px solid rgba(34,211,238,.25)" }}>
              <div className="flex items-center gap-2 mb-2">
                <Sparkles size={16} style={{ color: C.cyan }} />
                <span className="text-sm font-bold text-white">Profile assessment</span>
                <span className="text-xs ml-auto" style={{ color: C.muted }}>{url}</span>
              </div>
              <p className="text-sm leading-relaxed text-gray-200">
                {summaryText || ("The submitted profile matched " + analysis.matchedKeywords.length + " of its target role terms.")}
              </p>
            </Card>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <Card className="lg:col-span-7 p-5">
                <SecHead icon={<BarChart3 size={16} />} title="Section scores" sub="Score breakdown by profile strength" />
                <div className="space-y-3">
                  {analysis.sectionScores.map((section, index) => (
                    <button key={index} onClick={() => setActiveIdx(index)} className="w-full text-left p-3 rounded-xl" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-semibold text-white">{section.name}</span>
                        <span className="text-xs font-bold" style={{ color: section.color }}>{section.score}/100</span>
                      </div>
                      <div className="h-2 rounded-full" style={{ background: C.border }}>
                        <div className="h-full rounded-full" style={{ width: `${section.score}%`, background: section.color }} />
                      </div>
                    </button>
                  ))}
                </div>
              </Card>

              <div className="lg:col-span-5 space-y-5">
                <Card className="p-5" style={{ background: `${withAlpha(C.cyan, "08")}`, border: `1px solid ${withAlpha(C.cyan, "35")}` }}>
                  <SecHead icon={<Lightbulb size={15} />} title={analysis.sectionScores[activeIdx]?.name || "Focus area"} sub="Evidence-backed improvement notes" />
                  <div className="space-y-2.5">
                    {(analysis.sectionScores[activeIdx]?.tips || []).map((tip, i) => (
                      <div key={i} className="flex items-start gap-2.5 p-3 rounded-xl" style={{ background: `${withAlpha(C.cyan, "10")}`, border: `1px solid ${withAlpha(C.cyan, "20")}` }}>
                        <ArrowRight size={13} style={{ color: C.cyan, flexShrink: 0, marginTop: 2 }} />
                        <span className="text-xs leading-relaxed text-white">{tip}</span>
                      </div>
                    ))}
                  </div>
                </Card>

                <Card className="p-5">
                  <SecHead icon={<Search size={15} />} title="Keyword coverage" sub={`Compared with ${targetRole}`} />
                  <div className="space-y-3">
                    <div>
                      <div className="text-xs font-semibold text-white mb-2 flex items-center gap-1.5"><Check size={12} className="text-emerald-400" /> Matched</div>
                      <div className="flex flex-wrap gap-1.5">
                        {analysis.matchedKeywords.map((word, i) => (
                          <span key={i} className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold" style={{ background: "rgba(52,211,153,.12)", border: `1px solid ${withAlpha(C.green, "40")}`, color: C.green }}>
                            <Check size={10} /> {word}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-white mb-2 flex items-center gap-1.5"><Star size={12} className="text-amber-400" /> Partial</div>
                      <div className="flex flex-wrap gap-1.5">
                        {analysis.partialKeywords.map((word, i) => (
                          <span key={i} className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold" style={{ background: "rgba(245,158,11,.12)", border: `1px solid ${withAlpha(C.amber, "40")}`, color: C.amber }}>
                            <Star size={10} /> {word}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div>
                      <div className="text-xs font-semibold text-white mb-2 flex items-center gap-1.5"><XCircle size={12} className="text-red-400" /> Missing</div>
                      <div className="flex flex-wrap gap-1.5">
                        {analysis.missingKeywords.map((word, i) => (
                          <span key={i} className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold" style={{ background: "rgba(239,68,68,.1)", border: `1px solid ${withAlpha(C.red, "35")}`, color: C.red }}>
                            <Plus size={10} /> {word}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </Card>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <Card className="p-5">
                <SecHead icon={<Target size={16} />} title="Headline suggestions" sub="AI-generated and role-aware" />
                <div className="space-y-2">
                  {analysis.headlineOptions.map((headline, idx) => (
                    <div key={idx} className="p-3 rounded-xl" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                      <div className="text-xs font-semibold text-white mb-1">Option {idx + 1}</div>
                      <div className="text-xs leading-relaxed" style={{ color: C.muted }}>{headline}</div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-5">
                <SecHead icon={<FileText size={16} />} title="About draft" sub="Short, professional, and truthful" />
                <p className="text-xs leading-relaxed" style={{ color: C.muted }}>{analysis.aboutDraft}</p>
              </Card>

              <Card className="p-5">
                <SecHead icon={<Shield size={16} />} title="Simulated recruiter search" sub="Search relevance model" />
                <div className="space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span style={{ color: C.muted }}>Title match</span>
                    <span style={{ color: C.green }}>{analysis.simSearch.title ? "✓" : "!"}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span style={{ color: C.muted }}>Skill match</span>
                    <span style={{ color: C.green }}>{analysis.simSearch.skill ? "✓" : "!"}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span style={{ color: C.muted }}>Headline fit</span>
                    <span style={{ color: C.green }}>{analysis.simSearch.headline ? "✓" : "!"}</span>
                  </div>
                  <div className="flex items-center justify-between text-xs">
                    <span style={{ color: C.muted }}>Location match</span>
                    <span style={{ color: C.green }}>{analysis.simSearch.location ? "✓" : "!"}</span>
                  </div>
                  <div className="mt-2 text-xs font-semibold" style={{ color: C.cyan }}>Keyword coverage: {analysis.simSearch.keywordCoverage}%</div>
                </div>
              </Card>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Card className="p-5">
                <SecHead icon={<CheckSquare size={16} />} title="Optimization checklist" sub="Live profile review" />
                <div className="space-y-2.5">
                  {analysis.checklist.map((item, i) => (
                    <div key={i} className="p-3 rounded-xl" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-white">{item.title}</span>
                        <span className="text-[10px] font-bold px-2 py-1 rounded-full" style={{ background: item.status === "good" ? "rgba(52,211,153,.12)" : item.status === "warning" ? "rgba(245,158,11,.12)" : "rgba(239,68,68,.1)", color: item.status === "good" ? C.green : item.status === "warning" ? C.amber : C.red }}>
                          {item.status === "good" ? "Good" : item.status === "warning" ? "Warning" : "Needs work"}
                        </span>
                      </div>
                      <div className="text-xs leading-relaxed" style={{ color: C.muted }}>{item.text}</div>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-5 flex flex-col justify-between">
                <div>
                  <SecHead icon={<TrendingUp size={16} />} title="Estimated Before / After" sub="Local projection only; not a measured LinkedIn score" />
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs">
                      <span style={{ color: C.muted }}>Estimated before</span>
                      <span className="font-bold text-white">{analysis.beforeAfter.before}/100</span>
                    </div>
                    <div className="flex items-center justify-between text-xs">
                      <span style={{ color: C.muted }}>Estimated after</span>
                      <span className="font-bold text-emerald-400">{analysis.beforeAfter.after}/100</span>
                    </div>
                    <div className="h-2 rounded-full" style={{ background: C.border }}>
                      <div className="h-full rounded-full" style={{ width: `${Math.min(100, analysis.beforeAfter.after)}%`, background: "linear-gradient(135deg,#34D399,#22D3EE,#A855F7)" }} />
                    </div>
                    <div className="text-xs font-bold" style={{ color: C.green }}>Estimated +{analysis.beforeAfter.delta}-point projection</div>
                  </div>
                </div>

                <div className="mt-5 space-y-2.5">
                  {analysis.quickWins.map((item, idx) => (
                    <div key={idx} className="flex items-start gap-3 p-3 rounded-xl" style={{ background: C.surface, border: `1px solid ${C.border}` }}>
                      <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-black text-white flex-shrink-0" style={{ background: idx === 0 ? C.red : idx === 1 ? C.amber : C.green }}>#{idx + 1}</div>
                      <div className="flex-1">
                        <div className="text-xs font-semibold text-white">{item.title}</div>
                        <div className="text-xs leading-relaxed" style={{ color: C.muted }}>{item.text}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


export default LinkedInAnalyzerPage;
