import { useState } from "react";
import { C, withAlpha, Grad, Card, SecHead } from "../shared/uiPrimitives";
import { Sparkles, FolderOpen, RefreshCw, Lightbulb, Star, CheckSquare,
} from "lucide-react";

import { projectsApi,
} from "../../lib/api";

function ProjectAnalyzerPage() {
  const [step, setStep] = useState<"input" | "analyzing" | "results">("input");
  const [progress, setProgress] = useState(0);
  const [name, setName] = useState("");
  const [desc, setDesc] = useState("");
  const [uploadType, setUploadType] = useState<"github" | "zip">("github");
  const [githubUrl, setGithubUrl] = useState("");
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<any>(null);

  const startAnalysis = async () => {
    if (submitting) return;
    if (name.trim().length < 3 || desc.trim().length < 50) {
      setError("Project name must be at least 3 chars and description at least 50 chars.");
      return;
    }
    if (uploadType === "github" && !githubUrl) {
      setError("GitHub URL is required.");
      return;
    }
    if (uploadType === "zip" && !zipFile) {
      setError("Please select a zip file.");
      return;
    }

    setSubmitting(true);
    setError(null);
    setStep("analyzing"); 
    setProgress(0);
    
    const iv = setInterval(() => {
      setProgress(p => Math.min(p + (Math.random() * 10 + 5), 90));
    }, 500);

    try {
      const formData = new FormData();
      formData.append("project_name", name);
      formData.append("description", desc);
      formData.append("technologies", ""); // Let backend auto-detect
      
      if (uploadType === "github") {
        formData.append("github_url", githubUrl);
      } else if (zipFile) {
        formData.append("file", zipFile);
      }

      const result = await projectsApi.analyzeCodebase(formData);
      setAnalysisResult(result);
      clearInterval(iv);
      setProgress(100);
      setTimeout(() => setStep("results"), 400);
    } catch (err: any) {
      clearInterval(iv);
      setError(err.message || "Failed to analyze project");
      setStep("input");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex-1 overflow-y-auto" style={{ scrollbarWidth: "none" }}>
      <div className="p-6 space-y-6">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div>
            <div className="flex items-center gap-2.5 mb-1">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0" style={{ background: "rgba(52,211,153,.12)", color: C.green }}><FolderOpen size={18} /></div>
              <h1 className="text-xl font-bold text-white">Project Analyzer</h1>
            </div>
            <p className="text-sm ml-12" style={{ color: C.muted }}>Get <Grad>AI-powered feedback</Grad> on your projects — know exactly how they'll land in interviews.</p>
          </div>
          {step === "results" && (
            <button onClick={() => setStep("input")}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold"
              style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.muted }}>
              <RefreshCw size={14} /> Analyze Another
            </button>
          )}
        </div>

        {/* Input */}
        {step === "input" && (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <Card className="md:col-span-2 p-6" style={{ border: "1px solid rgba(52,211,153,.2)" }}>
              <SecHead icon={<FolderOpen size={16} />} title="Project Details" sub="Describe your project and provide codebase" />
              <div className="space-y-4">
                {error && (
                  <div className="p-3 rounded-xl text-sm text-red-400" style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.3)" }}>
                    {error}
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold mb-1.5" style={{ color: C.muted }}>Project Name *</label>
                  <input value={name} onChange={e => setName(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                    style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text, fontFamily: "'Inter',sans-serif" }} />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1.5" style={{ color: C.muted }}>Project Description *</label>
                  <textarea value={desc} onChange={e => setDesc(e.target.value)} rows={3}
                    className="w-full px-3 py-2.5 rounded-xl text-sm outline-none resize-none"
                    style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text, fontFamily: "'Inter',sans-serif" }} />
                </div>
                
                <div className="flex gap-4 mb-4">
                  <button onClick={() => setUploadType("github")} 
                    className="flex-1 py-2 rounded-xl text-sm font-semibold transition-all" 
                    style={{ background: uploadType === "github" ? `${withAlpha(C.green, "20")}` : C.surface, border: `1px solid ${uploadType === "github" ? C.green : C.border}`, color: uploadType === "github" ? C.green : C.muted }}>
                    GitHub Repository
                  </button>
                  <button onClick={() => setUploadType("zip")} 
                    className="flex-1 py-2 rounded-xl text-sm font-semibold transition-all" 
                    style={{ background: uploadType === "zip" ? `${withAlpha(C.purple, "20")}` : C.surface, border: `1px solid ${uploadType === "zip" ? C.purple : C.border}`, color: uploadType === "zip" ? C.purple : C.muted }}>
                    Upload ZIP
                  </button>
                </div>
                
                {uploadType === "github" ? (
                  <div>
                    <label className="block text-xs font-semibold mb-1.5" style={{ color: C.muted }}>GitHub URL *</label>
                    <input placeholder="https://github.com/username/project" value={githubUrl} onChange={e => setGithubUrl(e.target.value)} className="w-full px-3 py-2.5 rounded-xl text-sm outline-none"
                      style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text, fontFamily: "'Inter',sans-serif" }} />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold mb-1.5" style={{ color: C.muted }}>Upload Project (.zip) *</label>
                    <input type="file" accept=".zip" onChange={e => setZipFile(e.target.files?.[0] || null)} className="w-full px-3 py-2.5 rounded-xl text-sm outline-none file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-green-50 file:text-green-700 hover:file:bg-green-100"
                      style={{ background: C.surface, border: `1px solid ${C.border}`, color: C.text, fontFamily: "'Inter',sans-serif" }} />
                  </div>
                )}
                
                <button type="button" disabled={submitting} onClick={() => void startAnalysis()}
                  className="w-full py-3 rounded-xl text-sm font-bold text-white flex items-center justify-center gap-2 disabled:opacity-60"
                  style={{ background: "linear-gradient(135deg,#34D399,#A855F7)", boxShadow: "0 6px 20px rgba(52,211,153,.25)" }}>
                  <Sparkles size={15} /> {submitting ? "Analyzing..." : "Analyze Codebase"}
                </button>
              </div>
            </Card>
            
            <div className="space-y-4">
              <Card className="p-5">
                <div className="text-sm font-bold text-white mb-3">AI Stack Detection</div>
                <p className="text-xs" style={{ color: C.muted }}>Our AI automatically analyzes your codebase to identify your tech stack. You don't need to manually enter any technologies!</p>
              </Card>
              <Card className="p-4">
                <div className="text-xs font-bold text-white mb-2">What We Evaluate</div>
                {["Technical Complexity", "Code Quality", "Resume Value", "Tech Stack Usage"].map((c, i) => (
                  <div key={i} className="flex items-center gap-2 py-1.5 border-b last:border-b-0" style={{ borderColor: C.border }}>
                    <div className="w-1.5 h-1.5 rounded-full flex-shrink-0" style={{ background: C.green }} />
                    <span className="text-xs" style={{ color: C.muted }}>{c}</span>
                  </div>
                ))}
              </Card>
            </div>
          </div>
        )}

        {/* Analyzing */}
        {step === "analyzing" && (
          <Card className="p-12 flex flex-col items-center gap-6"
            style={{ background: "linear-gradient(135deg,rgba(52,211,153,.07),rgba(168,85,247,.05))", border: "1px solid rgba(52,211,153,.25)" }}>
            <div className="relative w-20 h-20">
              <div className="w-20 h-20 rounded-full animate-spin" style={{ border: `3px solid ${C.border}`, borderTopColor: C.green }} />
              <div className="absolute inset-0 flex items-center justify-center"><FolderOpen size={28} style={{ color: C.green }} /></div>
            </div>
            <div className="text-center">
              <div className="text-base font-bold text-white mb-1">AI is scanning your codebase…</div>
              <div className="text-sm" style={{ color: C.muted }}>Analyzing architecture & code patterns</div>
            </div>
            <div className="w-full max-w-sm">
              <div className="flex justify-between text-xs mb-2" style={{ color: C.muted }}><span>Processing…</span><span style={{ color: C.green }}>{Math.round(progress)}%</span></div>
              <div className="h-2 rounded-full" style={{ background: C.border }}>
                <div className="h-full rounded-full transition-all duration-300"
                  style={{ width: `${progress}%`, background: "linear-gradient(135deg,#34D399,#A855F7)", boxShadow: "0 0 10px rgba(52,211,153,.5)" }} />
              </div>
            </div>
          </Card>
        )}

        {/* Results */}
        {step === "results" && analysisResult && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: "Overall Score", value: `${analysisResult.overall_score}/100`, color: C.green, sub: "Project evaluation" },
                { label: "Technical Depth", value: `${analysisResult.technical_quality}/100`, color: C.cyan, sub: "Code architecture" },
                { label: "Resume Value", value: `${analysisResult.resume_value}/100`, color: C.purple, sub: "Impact potential" },
                { label: "Complexity", value: `${analysisResult.complexity_score}/100`, color: C.amber, sub: "Scope and difficulty" },
              ].map((s, i) => (
                <Card key={i} className="p-5" style={{ border: `1px solid ${withAlpha(s.color, "30")}` }}>
                  <div className="flex justify-between items-start mb-3">
                    <span className="text-xs font-semibold" style={{ color: C.muted }}>{s.label}</span>
                  </div>
                  <div className="text-2xl font-black mb-0.5" style={{ color: s.color }}>{s.value}</div>
                  <div className="text-xs" style={{ color: C.muted }}>{s.sub}</div>
                </Card>
              ))}
            </div>
            
            <Card className="p-6" style={{ background: `${withAlpha(C.green, "08")}`, border: `1px solid ${withAlpha(C.green, "30")}` }}>
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl flex flex-shrink-0 items-center justify-center" style={{ background: `${withAlpha(C.green, "20")}` }}>
                  <CheckSquare size={24} style={{ color: C.green }} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white mb-2">Summary</h3>
                  <p className="text-sm" style={{ color: C.muted }}>{analysisResult.summary}</p>
                  {analysisResult.detected_technologies && analysisResult.detected_technologies.length > 0 && (
                     <div className="mt-4">
                       <span className="text-xs font-semibold text-white mb-2 block">Detected Tech Stack:</span>
                       <div className="flex flex-wrap gap-2">
                         {analysisResult.detected_technologies.map((t: string, i: number) => (
                           <span key={i} className="text-xs px-2 py-1 rounded-md font-semibold" style={{ background: `${withAlpha(C.green, "20")}`, color: C.green, border: `1px solid ${withAlpha(C.green, "40")}` }}>{t}</span>
                         ))}
                       </div>
                     </div>
                  )}
                </div>
              </div>
            </Card>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <Card className="p-5">
                <SecHead icon={<Star size={16} />} title="Strengths" sub="What makes this project good" />
                <div className="space-y-2">
                  {analysisResult.strengths?.map((s: string, i: number) => (
                    <div key={i} className="flex items-start gap-2 p-2.5 rounded-xl" style={{ background: `${withAlpha(C.green, "08")}`, border: `1px solid ${withAlpha(C.green, "20")}` }}>
                      <div className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: C.green }} />
                      <span className="text-xs text-white leading-snug">{s}</span>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-5">
                <SecHead icon={<Lightbulb size={16} />} title="Suggested Improvements" sub="How to make it better" />
                <div className="space-y-2">
                  {analysisResult.suggested_improvements?.map((s: string, i: number) => (
                    <div key={i} className="flex items-start gap-2 p-2.5 rounded-xl" style={{ background: `${withAlpha(C.amber, "08")}`, border: `1px solid ${withAlpha(C.amber, "20")}` }}>
                      <div className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0" style={{ background: C.amber }} />
                      <span className="text-xs text-white leading-snug">{s}</span>
                    </div>
                  ))}
                </div>
              </Card>
            </div>
            
            <Card className="p-5" style={{ background: "rgba(168,85,247,.07)", border: "1px solid rgba(168,85,247,.2)" }}>
              <div className="flex items-center gap-2 mb-3"><Sparkles size={14} style={{ color: C.purple }} /><span className="text-sm font-bold text-white">Interview Questions They Might Ask</span></div>
              <div className="space-y-2">
                {analysisResult.interview_questions?.map((p: string, i: number) => (
                  <div key={i} className="p-2.5 rounded-xl text-xs text-white leading-snug"
                    style={{ background: "rgba(168,85,247,.08)", border: "1px solid rgba(168,85,247,.2)" }}>{p}</div>
                ))}
              </div>
            </Card>
          </>
        )}
      </div>
    </div>
  );
}


// ─── Footer ───

export default ProjectAnalyzerPage;
