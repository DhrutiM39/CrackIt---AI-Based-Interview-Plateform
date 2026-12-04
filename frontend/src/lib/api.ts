// ─── Centralized API client ───────────────────────────────────────────────────
// Uses native fetch with automatic Authorization header injection.

import { clearAuth, getToken } from "./auth";

const BASE_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:8000").replace(/\/+$/, "");
const FALLBACK_BASE_URL = BASE_URL.replace("localhost", "127.0.0.1");

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface RequestOptions {
  body?: unknown;
  headers?: Record<string, string>;
}

async function fetchWithFallback(path: string, init: RequestInit): Promise<Response> {
  try {
    return await fetch(`${BASE_URL}${path}`, init);
  } catch {
    if (FALLBACK_BASE_URL !== BASE_URL) {
      try {
        return await fetch(`${FALLBACK_BASE_URL}${path}`, init);
      } catch {
        // Fall through to unified backend unreachable error
      }
    }
    throw new Error(`Unable to reach the CrackIt backend at ${BASE_URL}. Start FastAPI and try again.`);
  }
}

async function request<T>(
  method: HttpMethod,
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const token = getToken();

  const isFormData = options.body instanceof FormData;

  const headers: Record<string, string> = {
    ...options.headers,
  };

  if (!isFormData) {
    headers["Content-Type"] = "application/json";
  }

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetchWithFallback(path, {
    method,
    headers,
    body: isFormData ? (options.body as FormData) : (options.body ? JSON.stringify(options.body) : undefined),
  });

  // 401 on protected routes → clear auth and redirect to login
  if (res.status === 401 && !path.startsWith("/auth/")) {
    clearAuth();
    window.location.href = "/";
    throw new Error("Unauthorized — please log in again");
  }

  // Parse error response
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const err = await res.json();
      detail = err.detail ?? err.message ?? detail;
    } catch { /* ignore */ }
    throw new Error(detail);
  }

  // 204 No Content
  if (res.status === 204) return undefined as unknown as T;

  return res.json() as Promise<T>;
}

// ─── Convenience methods ──────────────────────────────────────────────────────
export const api = {
  get:    <T>(path: string, opts?: RequestOptions) => request<T>("GET",    path, opts),
  post:   <T>(path: string, opts?: RequestOptions) => request<T>("POST",   path, opts),
  put:    <T>(path: string, opts?: RequestOptions) => request<T>("PUT",    path, opts),
  patch:  <T>(path: string, opts?: RequestOptions) => request<T>("PATCH",  path, opts),
  delete: <T>(path: string, opts?: RequestOptions) => request<T>("DELETE", path, opts),
};

// ─── Auth-specific API calls ──────────────────────────────────────────────────
export interface AuthResponse {
  access_token: string;
  token_type: string;
  user: {
    id: string;
    full_name: string;
    email: string;
  };
}

export interface MeResponse {
  id: string;
  full_name: string;
  email: string;
  target_job_role?: string;
  experience_level?: string;
  streak_count: number;
}

export const authApi = {
  signup: (full_name: string, email: string, password: string) =>
    api.post<AuthResponse>("/auth/signup", { body: { full_name, email, password } }),

  login: (email: string, password: string) =>
    api.post<AuthResponse>("/auth/login", { body: { email, password } }),

  me: () => api.get<MeResponse>("/auth/me"),
};

// ─── Resume-specific API calls ────────────────────────────────────────────────
export interface SectionScore {
  name: string;
  score: number;
  tips: string[];
}

export interface KeywordMatch {
  word: string;
  found: boolean;
}

export interface ResumeAnalysisResult {
  overall_score: number;
  ats_score: number;
  job_role_match: number;
  readability_score: number;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  skills: string[];
  missing_skills: string[];
  formatting_issues: string[];
  improvements: string[];
  sections: SectionScore[];
  keywords: KeywordMatch[];
  ai_feedback?: string;
  full_analysis?: {
    candidate?: { name?: string | null; email?: string | null; phone?: string | null };
    overall_score?: number;
    ats_score?: number;
    readability_score?: number;
    keyword_match_score?: number;
    summary_feedback?: string;
    sections?: Record<string, { name?: string; score?: number; tips?: string[] }>;
    detected_skills?: Array<{ skill: string; category?: string; confidence?: number }>;
    found_keywords?: string[];
    missing_keywords?: string[];
    priority_action_plan?: Array<{
      section: string;
      action: string;
      potential_gain: number;
      impact: string;
    }>;
  };
}

export const resumeApi = {
  analyze: (file: File, targetRole?: string) => {
    const formData = new FormData();
    formData.append("file", file);
    if (targetRole) {
      formData.append("target_role", targetRole);
    }
    return api.post<ResumeAnalysisResult>("/resume/analyze", { body: formData });
  },
  
  getHistory: () => api.get<any[]>("/resume/analyses"),
};

// ─── Prep-specific API calls ──────────────────────────────────────────────────
export const subjectsApi = {
  getAll: () => api.get<any[]>("/subjects"),
  getDetail: (id: string | number) => api.get<any>(`/subjects/${id}`),
  getQuestions: (id: string | number) => api.get<any[]>(`/subjects/${id}/questions`),
  submitAnswer: (questionId: string | number, answer: string) => 
    api.post<any>(`/subjects/questions/${questionId}/answer`, { body: { answer } }),
};

export const domainsApi = {
  getAll: () => api.get<any[]>("/domains"),
  getDetail: (id: string | number) => api.get<any>(`/domains/${id}`),
  markExplored: (id: string | number) => api.post<{ domain_id: number; progress: number }>(`/domains/${id}/explore`),
  getQuestions: (id: string | number) => api.get<any[]>(`/domains/${id}/questions`),
  submitAnswer: (questionId: string | number, answer: string) => 
    api.post<any>(`/domains/questions/${questionId}/answer`, { body: { answer } }),
};

export const aiPrepApi = {
  generateQuestions: (params: {
    job_role?: string;
    domain?: string;
    skills?: string[];
    difficulty?: string;
    number_of_questions?: number;
    category?: string;
  }) => api.post<any>("/questions/generate", { body: params }),
};

// ─── Interview-specific API calls ──────────────────────────────────────────────

export interface InterviewSessionPayload {
  interview_type: string;
  target_role: string;
  difficulty: string;
}

export interface QuestionAnswerPayload {
  question_text: string;
  sequence_no: number;
  answer_text?: string;
  ai_score?: number;
  ai_feedback?: string;
}

export interface InterviewAnswerEvaluation {
  overall_score: number;
  rubric: {
    technical_correctness: number;
    relevance: number;
    completeness: number;
    clarity_structure: number;
  };
  strengths: string[];
  missing_points: string[];
  incorrect_or_unclear_points: string[];
  improvement_suggestions: string[];
  improved_answer_outline: string[];
  recommended_topics: string[];
  feedback_summary: string;
}

export interface InterviewAnswerResponse {
  question_id: number;
  answer_id: number;
  evaluation: InterviewAnswerEvaluation;
  next_question?: { id: number; sequence_no: number; question_text: string } | null;
  completed: boolean;
}

export interface InterviewStartResponse {
  session: {
    id: number;
    user_id: string;
    interview_type?: string;
    target_role?: string;
    difficulty?: string;
    status?: string;
    started_at?: string;
    ended_at?: string | null;
  };
  total_questions: number;
  question?: { id: number; sequence_no: number; question_text: string; category?: string } | null;
  questions?: { id: number; sequence_no: number; question_text: string; category?: string }[];
}

export interface InterviewFinishResponse {
  session_id: number;
  status: "completed" | "abandoned";
  ended_at: string;
  answered_questions: number;
  total_questions: number;
  report_status: "pending" | "not_available";
}

export const interviewsApi = {
  start: (payload: {
    interview_type: string;
    target_role: string;
    difficulty: string;
    number_of_questions?: number;
    experience_level?: string;
    duration?: string;
    language?: string;
  }) => api.post<InterviewStartResponse>("/interview/start", { body: payload }),
  answer: (payload: { session_id: number; question_id: number; answer_text: string }) =>
    api.post<InterviewAnswerResponse>("/interview/answer", { body: payload }),
  get: (sessionId: number) => api.get<any>(`/interview/${sessionId}`),
  finish: (sessionId: number, reason: "completed" | "abandoned" = "completed") =>
    api.post<InterviewFinishResponse>(`/interview/${sessionId}/finish`, { body: { reason } }),
  history: () => api.get<any[]>("/interview/history"),
  createSession: (payload: InterviewSessionPayload) =>
    api.post<any>("/interviews/sessions", { body: payload }),

  saveAnswer: (sessionId: number, payload: QuestionAnswerPayload) =>
    api.post<any>(`/interviews/sessions/${sessionId}/answers`, { body: payload }),

  endSession: (sessionId: number) =>
    api.post<any>(`/interviews/sessions/${sessionId}/end`),

  listSessions: () => api.get<any[]>("/interviews/sessions"),
};

// ─── Report-specific API calls ────────────────────────────────────────────────

export interface QuestionPerformance {
  sequence_no: number;
  question_text: string;
  answer_text?: string;
  score?: number;
  feedback?: string;
  grade?: string;
}

export interface Report {
  id: number;
  session_id: number;
  user_name?: string;
  target_role?: string;
  interview_type?: string;
  difficulty?: string;
  interview_date?: string;
  duration_seconds?: number;
  overall_score?: number;
  technical_score?: number;
  communication_score?: number;
  strengths?: string[];
  weaknesses?: string[];
  missed_concepts?: string[];
  recommended_topics?: string[];
  summary?: string;
  next_steps?: string[];
  question_performance?: QuestionPerformance[];
  generated_at?: string;
}

export interface ReportSummary {
  id: number;
  session_id: number;
  target_role?: string;
  interview_type?: string;
  difficulty?: string;
  interview_date?: string;
  overall_score?: number;
  technical_score?: number;
  communication_score?: number;
  generated_at?: string;
}

export const reportsApi = {
  generate: (session_id: number) =>
    api.post<Report>("/reports/generate", { body: { session_id } }),

  list: () => api.get<ReportSummary[]>("/reports"),

  getById: (id: number) => api.get<Report>(`/reports/${id}`),

  /** Download PDF — returns a Blob URL for <a> download. */
  downloadPdf: async (id: number, filename: string): Promise<void> => {
    const token = getToken();
    const res = await fetchWithFallback(`/reports/${id}/pdf`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) throw new Error(`PDF download failed: HTTP ${res.status}`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  },
};

// ─── Dashboard API ────────────────────────────────────────────────────────────

export interface DashboardMetrics {
  overall_progress: number;
  study_streak: number;
  mock_interviews_done: number;
  average_interview_score: number;
  latest_interview_score?: number;
  goals_completed: number;
  total_goals: number;

  weekly_activity: { day: string; topics: number; mock: number }[];
  monthly_progress: { week: string; progress: number; target: number }[];
  skills_growth: { month: string; DSA: number; System: number; OOP: number; SQL: number }[];
  recent_activity: { id: string; type: string; label: string; time: string; color: string }[];

  subject_completion: { id: number; name: string; progress: number; color: string }[];
  domain_completion: { id: number; name: string; progress: number; color: string }[];

  interview_history: { type: string; score: number; date: string; grade: string; color: string }[];
  analysis_history: { name: string; score: number; color: string; date?: string; type: string }[];
}

export const dashboardApi = {
  getMetrics: () => api.get<DashboardMetrics>("/dashboard/metrics"),
};

// ─── New Feature APIs ─────────────────────────────────────────────────────────

export const linkedinApi = {
  analyze: (payload: any) => api.post<any>("/linkedin/analyze", { body: payload }),
  getHistory: () => api.get<any[]>("/linkedin/analyses"),
  getById: (id: string | number) => api.get<any>(`/linkedin/analyses/${id}`),
};

export const projectsApi = {
  analyze: (payload: any) => api.post<any>("/projects/analyze", { body: payload }),
  analyzeCodebase: (formData: FormData) => api.post<any>("/projects/analyze-codebase", { body: formData }),
  list: () => api.get<any[]>("/projects"),
  getById: (id: string | number) => api.get<any>(`/projects/${id}`),
};

export const notificationsApi = {
  list: () => api.get<any[]>("/notifications"),
  markRead: (id: string | number) => api.patch<any>(`/notifications/${id}/read`),
};

export const profileApi = {
  get: () => api.get<any>("/profile"),
  update: (payload: any) => api.patch<any>("/profile", { body: payload }),
};

export const settingsApi = {
  get: () => api.get<any>("/settings"),
  update: (payload: any) => api.patch<any>("/settings", { body: payload }),
};
