// ─── Centralized API client ───────────────────────────────────────────────────
// Uses native fetch with automatic Authorization header injection.

import { clearAuth, getToken } from "./auth";

const BASE_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:8000").replace(/\/+$/, "");
const FALLBACK_BASE_URL = BASE_URL.replace("localhost", "127.0.0.1");

type HttpMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";

interface RequestOptions {
  body?: object | FormData;
  headers?: Record<string, string>;
}

export interface PaginationQuery {
  limit?: number;
  offset?: number;
}

function buildQuery(params?: PaginationQuery): string {
  if (!params) return "";
  const sp = new URLSearchParams();
  if (params.limit !== undefined) sp.set("limit", String(params.limit));
  if (params.offset !== undefined) sp.set("offset", String(params.offset));
  const qs = sp.toString();
  return qs ? `?${qs}` : "";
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

// 401 on protected routes → clear auth and notify app to redirect to /login
  if (res.status === 401 && !path.startsWith("/auth/")) {
    clearAuth();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("crackit:unauthorized"));
      if (window.location.pathname !== "/login") {
        window.history.pushState({}, "", "/login");
        window.dispatchEvent(new PopStateEvent("popstate"));
      }
    }
    throw new Error("Unauthorized — please log in again");
  }

  // Parse error response
  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const err = (await res.json()) as { detail?: string; message?: string };
      detail = err.detail ?? err.message ?? detail;
    } catch { /* ignore */ }
    throw new Error(detail);
  }

  // 204 No Content
  if (res.status === 204) return undefined as unknown as T;

  return res.json() as Promise<T>;
}

async function downloadBinary(path: string, filename: string, label: string): Promise<void> {
  const token = getToken();
  const res = await fetchWithFallback(path, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error(`${label} download failed: HTTP ${res.status}`);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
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
    role?: string;
    is_verified?: boolean;
  };
}

export interface MeResponse {
  id: string;
  full_name: string;
  email: string;
  target_job_role?: string;
  experience_level?: string;
  streak_count: number;
  role?: string;
  is_verified?: boolean;
}

export interface AuditLogEntry {
  id: number;
  user_id?: string | null;
  action: string;
  resource_type?: string | null;
  resource_id?: string | null;
  ip_address?: string | null;
  created_at: string;
}

export const authApi = {
  signup: (full_name: string, email: string, password: string) =>
    api.post<AuthResponse>("/auth/signup", { body: { full_name, email, password } }),

  login: (email: string, password: string) =>
    api.post<AuthResponse>("/auth/login", { body: { email, password } }),

  forgotPassword: (email: string) =>
    api.post<{ message: string }>("/auth/forgot-password", { body: { email } }),

  resetPassword: (access_token: string, new_password: string) =>
    api.post<{ message: string }>("/auth/reset-password", { body: { access_token, new_password } }),

  changePassword: (current_password: string, new_password: string) =>
    api.post<{ message: string }>("/auth/change-password", { body: { current_password, new_password } }),

  me: () => api.get<MeResponse>("/auth/me"),
};

export const adminApi = {
  getAuditLogs: () => api.get<AuditLogEntry[]>("/auth/admin/audit-logs"),
  cleanupLinkedInRetention: () => api.post<{ deleted_count: number; retention_days: number }>("/linkedin/retention/cleanup"),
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

export interface PriorityActionPlanItem {
  section: string;
  action: string;
  potential_gain: number;
  impact: string;
}

export interface ResumeFullAnalysis {
  overall_score: number;
  ats_score: number;
  readability_score?: number;
  keyword_match_score?: number;
  summary_feedback?: string;
  summary?: string;
  sections?: Record<string, SectionScore> | SectionScore[];
  detected_skills?: Array<{ skill: string; category?: string; confidence?: number }>;
  found_keywords?: string[];
  missing_keywords?: string[];
  priority_action_plan?: PriorityActionPlanItem[];
  recommendations?: Array<{ priority?: string; issue?: string; evidence?: string[]; why?: string; recommendation?: string; section?: string }>;
  scores?: Record<string, number>;
  candidate?: { name?: string; email?: string };
  signed_url?: string;
  fallback_used?: boolean;
}

export interface ResumeAnalysisResult {
  success?: boolean;
  resume_id?: number | null;
  overall_score: number;
  ats_score: number;
  job_role_match?: number;
  readability_score?: number;
  summary?: string;
  ai_feedback?: string;
  full_analysis?: ResumeFullAnalysis;
  fallback_used?: boolean;
  persisted?: boolean;
  message?: string;
  strengths?: string[];
  weaknesses?: string[];
  skills?: string[];
  missing_skills?: string[];
  formatting_issues?: string[];
  improvements?: string[];
  sections?: SectionScore[];
  keywords?: KeywordMatch[];
}

export interface ResumeHistoryItem {
  id: number;
  uploaded_at: string;
  ats_score?: number | null;
  ai_feedback?: string | null;
  resume_file_url?: string | null;
  signed_url?: string | null;
}

export const resumeApi = {
  analyze: (file: File, targetRole?: string, jobDescription?: string) => {
    const formData = new FormData();
    formData.append("file", file);
    if (targetRole) formData.append("target_role", targetRole);
    if (jobDescription) formData.append("job_description", jobDescription);
    return api.post<ResumeAnalysisResult>("/resume/analyze", { body: formData });
  },

  analyzeSample: (targetRole?: string, jobDescription?: string) => {
    const formData = new FormData();
    if (targetRole) formData.append("target_role", targetRole);
    if (jobDescription) formData.append("job_description", jobDescription);
    return api.post<ResumeAnalysisResult>("/resume/sample", { body: formData });
  },

  getHistory: (pagination?: PaginationQuery) =>
    api.get<ResumeHistoryItem[]>(`/resume/analyses${buildQuery(pagination)}`),

  getById: (id: number | string) => api.get<ResumeHistoryItem>(`/resume/analyses/${id}`),

  delete: (id: number) => api.delete<{ deleted: boolean; id: number }>(`/resume/${id}`),

  downloadPdf: (id: number, filename: string) =>
    downloadBinary(`/resume/analyses/${id}/pdf`, filename, "Resume PDF"),
};

// ─── Prep-specific API calls ──────────────────────────────────────────────────
export interface TopicStatusItem {
  id?: number;
  name: string;
  done: boolean;
  q: number;
  current: boolean;
  ytLink?: string;
}

export interface SubjectSummary {
  id: number;
  subject_name: string;
  icon?: string | null;
  difficulty?: string | null;
  tags?: string[] | null;
  progress: number;
  total_topics: number;
  done_topics: number;
  streak: number;
}

export interface SubjectDetail extends SubjectSummary {
  topics: TopicStatusItem[];
}

export interface DomainSummary {
  id: number;
  domain_name: string;
  icon?: string | null;
  progress: number;
  total_topics: number;
  done_topics: number;
  streak: number;
}

export interface DomainDetail extends DomainSummary {
  topics: TopicStatusItem[];
}

export interface QuestionItem {
  id: number;
  question: string;
  difficulty?: string | null;
  topic_id: number;
  question_type?: "MCQ" | "Theory" | null;
  options: string[];
  completed: boolean;
  score?: number | null;
}

export interface SubmitAnswerResponse {
  is_correct: boolean;
  score: number;
  feedback?: string | null;
  correct_answer?: string | null;
}

export interface BookmarkItem {
  question_id: number;
  bookmarked: boolean;
  question?: string | null;
  difficulty?: string | null;
  topic_id?: number | null;
}

export interface GeneratedQuestionItem {
  question: string;
  category: string;
  difficulty: string;
  topic: string;
  suggested_answer?: string | null;
}

export interface GeneratedQuestionsResponse {
  questions: GeneratedQuestionItem[];
  fallback_used?: boolean;
}

export const subjectsApi = {
  getAll: (pagination?: PaginationQuery) =>
    api.get<SubjectSummary[]>(`/subjects${buildQuery(pagination)}`),
  getDetail: (id: string | number) => api.get<SubjectDetail>(`/subjects/${id}`),
  getQuestions: (id: string | number, pagination?: PaginationQuery) =>
    api.get<QuestionItem[]>(`/subjects/${id}/questions${buildQuery(pagination)}`),
  submitAnswer: (questionId: string | number, answer: string) =>
    api.post<SubmitAnswerResponse>(`/subjects/questions/${questionId}/answer`, { body: { answer } }),
  getBookmarks: (pagination?: PaginationQuery) =>
    api.get<BookmarkItem[]>(`/subjects/bookmarks${buildQuery(pagination)}`),
  addBookmark: (questionId: number) =>
    api.post<BookmarkItem>(`/subjects/questions/${questionId}/bookmark`),
  removeBookmark: (questionId: number) =>
    api.delete<{ question_id: number; bookmarked: boolean }>(`/subjects/questions/${questionId}/bookmark`),
};

export const domainsApi = {
  getAll: (pagination?: PaginationQuery) =>
    api.get<DomainSummary[]>(`/domains${buildQuery(pagination)}`),
  getDetail: (id: string | number) => api.get<DomainDetail>(`/domains/${id}`),
  markExplored: (id: string | number) =>
    api.post<{ domain_id: number; progress: number }>(`/domains/${id}/explore`),
  getQuestions: (id: string | number, pagination?: PaginationQuery) =>
    api.get<QuestionItem[]>(`/domains/${id}/questions${buildQuery(pagination)}`),
  submitAnswer: (questionId: string | number, answer: string) =>
    api.post<SubmitAnswerResponse>(`/domains/questions/${questionId}/answer`, { body: { answer } }),
};

export const aiPrepApi = {
  generateQuestions: (params: {
    job_role?: string;
    domain?: string;
    skills?: string[];
    difficulty?: string;
    number_of_questions?: number;
    category?: string;
  }) => api.post<GeneratedQuestionsResponse>("/questions/generate", { body: params }),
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

export interface InterviewSessionRecord {
  id: number;
  user_id: string;
  interview_type?: string;
  target_role?: string;
  difficulty?: string;
  status?: string;
  started_at?: string;
  ended_at?: string | null;
}

export interface InterviewQuestionItem {
  id: number;
  sequence_no: number;
  question_text: string;
  category?: string;
  answer?: {
    id: number;
    answer_text?: string;
    ai_score?: number;
    ai_feedback?: string;
  } | null;
}

export interface InterviewSessionDetail {
  session: InterviewSessionRecord;
  questions: InterviewQuestionItem[];
  next_question?: InterviewQuestionItem | null;
}

export interface InterviewStartResponse {
  session: InterviewSessionRecord;
  total_questions: number;
  question?: InterviewQuestionItem | null;
  questions?: InterviewQuestionItem[];
  fallback_used?: boolean;
}

export interface InterviewFinishResponse {
  session_id: number;
  status: "completed" | "abandoned";
  ended_at: string;
  answered_questions: number;
  total_questions: number;
  report_status: "pending" | "not_available";
}

export interface SavedQuestionAnswerResponse {
  question_id: number;
  answer_id?: number | null;
  question_text: string;
  sequence_no: number;
  answer_text?: string | null;
  ai_score?: number | null;
  ai_feedback?: string | null;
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

  answerBySession: (sessionId: number, payload: { question_id: number; answer_text: string }) =>
    api.post<InterviewAnswerResponse>(`/interview/${sessionId}/answer`, { body: payload }),

  get: (sessionId: number) => api.get<InterviewSessionDetail>(`/interview/${sessionId}`),

  resume: (sessionId: number) => api.post<InterviewSessionDetail>(`/interview/${sessionId}/resume`),

  finish: (sessionId: number, reason: "completed" | "abandoned" = "completed") =>
    api.post<InterviewFinishResponse>(`/interview/${sessionId}/finish`, { body: { reason } }),

  end: (sessionId: number, reason: "completed" | "abandoned" = "completed") =>
    api.post<InterviewFinishResponse>(`/interview/${sessionId}/end`, { body: { reason } }),

  history: (pagination?: PaginationQuery) =>
    api.get<InterviewSessionRecord[]>(`/interview/history${buildQuery(pagination)}`),

  createSession: (payload: InterviewSessionPayload) =>
    api.post<InterviewSessionRecord>("/interviews/sessions", { body: payload }),

  saveAnswer: (sessionId: number, payload: QuestionAnswerPayload) =>
    api.post<SavedQuestionAnswerResponse>(`/interviews/sessions/${sessionId}/answers`, { body: payload }),

  endSession: (sessionId: number) =>
    api.post<InterviewFinishResponse>(`/interviews/sessions/${sessionId}/end`),

  listSessions: (pagination?: PaginationQuery) =>
    api.get<InterviewSessionRecord[]>(`/interviews/sessions${buildQuery(pagination)}`),
};

// ─── Report & Evaluation API calls ────────────────────────────────────────────
export interface QuestionPerformance {
  sequence_no: number;
  question_text: string;
  answer_text?: string;
  score?: number;
  feedback?: string;
  grade?: string;
}

export interface PreviousComparison {
  previous_session_id?: number;
  previous_overall_score: number;
  delta: number;
  trend: "improved" | "declined" | "steady";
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
  confidence_score?: number;
  previous_comparison?: PreviousComparison | null;
  strengths?: string[];
  weaknesses?: string[];
  missed_concepts?: string[];
  recommended_topics?: string[];
  summary?: string;
  next_steps?: string[];
  fallback_used?: boolean;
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

  list: (pagination?: PaginationQuery) =>
    api.get<ReportSummary[]>(`/reports${buildQuery(pagination)}`),

  getById: (id: number) => api.get<Report>(`/reports/${id}`),

  downloadPdf: (id: number, filename: string) =>
    downloadBinary(`/reports/${id}/pdf`, filename, "PDF"),
};

export const evaluationApi = {
  getBySession: (sessionId: number) => api.get<Report>(`/evaluation/${sessionId}`),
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

export type DashboardRange = "week" | "month" | "all";

export const dashboardApi = {
  getMetrics: (range?: DashboardRange) =>
    api.get<DashboardMetrics>(range ? `/dashboard/metrics?range=${encodeURIComponent(range)}` : "/dashboard/metrics"),
};

// ─── LinkedIn, Project, Roadmap, Notifications, Profile & Settings APIs ────────
export interface LinkedInAnalyzePayload {
  headline?: string;
  about?: string;
  experience?: string;
  skills?: string[];
  education?: string;
  projects?: string;
  certifications?: string;
  linkedin_url?: string;
  profile_text?: string;
}

export interface LinkedInAnalysisDetail {
  id?: number | null;
  linkedin_url?: string | null;
  profile_score: number;
  headline_score: number;
  about_score: number;
  experience_score: number;
  skills_score: number;
  education_score: number;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  missing_sections: string[];
  keyword_suggestions: string[];
  improvement_suggestions: string[];
  tos_warning?: string;
  fallback_used?: boolean;
  persisted?: boolean;
  analyzed_at?: string;
}

export interface LinkedInAnalysisSummaryItem {
  id: number;
  linkedin_url?: string | null;
  analysis_score?: number | null;
  analyzed_at?: string | null;
}

export const linkedinApi = {
  analyze: (payload: LinkedInAnalyzePayload) =>
    api.post<LinkedInAnalysisDetail>("/linkedin/analyze", { body: payload }),
  getHistory: (pagination?: PaginationQuery) =>
    api.get<LinkedInAnalysisSummaryItem[]>(`/linkedin/analyses${buildQuery(pagination)}`),
  getById: (id: string | number) => api.get<LinkedInAnalysisDetail>(`/linkedin/analyses/${id}`),
  downloadPdf: (id: number, filename: string) =>
    downloadBinary(`/linkedin/analyses/${id}/pdf`, filename, "LinkedIn PDF"),
};

export interface ProjectAnalyzePayload {
  project_name: string;
  description: string;
  technologies: string[];
  github_url?: string;
  live_url?: string;
  role?: string;
  features?: string;
  challenges?: string;
}

export interface ProjectAnalysisDetail {
  id?: number | null;
  project_id?: number | null;
  overall_score: number;
  technical_quality: number;
  complexity_score: number;
  resume_value: number;
  summary: string;
  strengths: string[];
  weaknesses: string[];
  missing_features: string[];
  interview_questions: string[];
  suggested_improvements: string[];
  detected_technologies: string[];
  language_breakdown?: Record<string, number>;
  manifest_files_detected?: string[];
  github_fallback_used?: boolean;
  fallback_used?: boolean;
  persisted?: boolean;
}

export interface ProjectSummaryItem {
  id: number;
  project_title: string;
  description?: string | null;
  github_url?: string | null;
  created_at?: string | null;
  analysis?: Partial<ProjectAnalysisDetail> & { ai_score?: number | null } | null;
}

export interface ProjectRecordDetail {
  id: number;
  user_id: string;
  project_title: string;
  description?: string | null;
  github_url?: string | null;
  live_url?: string | null;
  created_at?: string | null;
  analysis?: Partial<ProjectAnalysisDetail> & { ai_score?: number | null } | null;
}

export const projectsApi = {
  analyze: (payload: ProjectAnalyzePayload) =>
    api.post<ProjectAnalysisDetail>("/projects/analyze", { body: payload }),
  analyzeCodebase: (formData: FormData) =>
    api.post<ProjectAnalysisDetail>("/projects/analyze-codebase", { body: formData }),
  list: (pagination?: PaginationQuery) =>
    api.get<ProjectSummaryItem[]>(`/projects${buildQuery(pagination)}`),
  getById: (id: string | number) => api.get<ProjectRecordDetail>(`/projects/${id}`),
};

export interface RoadmapSkillAssessment {
  skill: string;
  current_level: number;
  target_level?: number;
}

export interface RoadmapGapItem {
  skill: string;
  current_level: number;
  target_level: number;
  gap: number;
  priority: "High" | "Medium" | "Low";
}

export interface RoadmapTaskItem {
  id: string;
  title: string;
  skill: string;
  estimated_hours: number;
}

export interface RoadmapWeekItem {
  week: number;
  focus: string;
  goals: string[];
  tasks: RoadmapTaskItem[];
}

export interface RoadmapData {
  id: number;
  user_id: string;
  roadmap_title: string;
  target_role: string;
  status: "active" | "archived";
  progress_percentage: number;
  skill_gaps: RoadmapGapItem[];
  weeks: RoadmapWeekItem[];
  completed_items: string[];
  fallback_used: boolean;
  created_at?: string | null;
}

export interface RoadmapGeneratePayload {
  target_role: string;
  weeks?: number;
  skills: RoadmapSkillAssessment[];
  regenerate?: boolean;
}

export interface RoadmapPatchPayload {
  roadmap_title?: string;
  weeks?: RoadmapWeekItem[];
  item_id?: string;
  completed?: boolean;
}

export const roadmapApi = {
  generate: (payload: RoadmapGeneratePayload) =>
    api.post<RoadmapData>("/roadmap/generate", { body: payload }),
  getActive: () => api.get<RoadmapData>("/roadmap"),
  history: (pagination?: PaginationQuery) =>
    api.get<RoadmapData[]>(`/roadmap/history${buildQuery(pagination)}`),
  patch: (payload: RoadmapPatchPayload) =>
    api.patch<RoadmapData>("/roadmap", { body: payload }),
};

export interface NotificationItem {
  id: number;
  notification_type: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export const notificationsApi = {
  list: (pagination?: PaginationQuery) =>
    api.get<NotificationItem[]>(`/notifications${buildQuery(pagination)}`),
  markRead: (id: string | number) =>
    api.patch<{ status: string; id: number }>(`/notifications/${id}/read`),
};

export interface ProfileData {
  id: string;
  full_name: string;
  email: string;
  profile_photo?: string | null;
  target_job_role?: string | null;
  experience_level?: string | null;
  streak_count: number;
  role: string;
  is_verified: boolean;
  created_at?: string | null;
}

export interface ProfileUpdatePayload {
  full_name?: string;
  target_job_role?: string;
  experience_level?: string;
  profile_photo?: string;
}

export const profileApi = {
  get: () => api.get<ProfileData>("/profile"),
  update: (payload: ProfileUpdatePayload) => api.patch<ProfileData>("/profile", { body: payload }),
  uploadPhoto: (file: File) => {
    const formData = new FormData();
    formData.append("file", file);
    return api.post<{ profile_photo: string; signed_url?: string | null }>("/profile/photo", { body: formData });
  },
};

export interface SettingsData {
  id?: number | null;
  theme: "light" | "dark" | "system";
  language: string;
  email_notifications: boolean;
  push_notifications: boolean;
}

export interface SettingsUpdatePayload {
  theme?: "light" | "dark" | "system";
  language?: string;
  email_notifications?: boolean;
  push_notifications?: boolean;
}

export interface UserDataExport {
  user: ProfileData | null;
  settings: SettingsData | null;
  resumes: ResumeHistoryItem[];
  linkedin_analyses: LinkedInAnalysisSummaryItem[];
  projects: ProjectSummaryItem[];
  interview_sessions: InterviewSessionRecord[];
  roadmaps: RoadmapData[];
  notifications: NotificationItem[];
}

export const settingsApi = {
  get: () => api.get<SettingsData>("/settings"),
  update: (payload: SettingsUpdatePayload) => api.patch<SettingsData>("/settings", { body: payload }),
  exportData: () => api.get<UserDataExport>("/settings/export"),
  deleteAccount: () => api.delete<{ deleted: boolean; user_id: string }>("/settings/account"),
};
