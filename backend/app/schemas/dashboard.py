from typing import List, Optional

from pydantic import BaseModel


class DailyGoal(BaseModel):
    id: str
    label: str
    completed: int
    target: int


class ActivityPoint(BaseModel):
    period: str
    questions: int
    interviews: int


class ProgressBreakdown(BaseModel):
    name: str
    progress: int
    color: str
    kind: str


class CompletionSlice(BaseModel):
    name: str
    value: int
    color: str


class SkillScore(BaseModel):
    metric: str
    score: int


class RecentActivity(BaseModel):
    id: str
    type: str
    label: str
    time: str
    color: str


class SubjectCompletion(BaseModel):
    id: int
    name: str
    progress: int
    color: str


class DomainCompletion(BaseModel):
    id: int
    name: str
    progress: int
    color: str


class InterviewHistoryItem(BaseModel):
    type: str
    score: int
    date: str
    grade: str
    color: str


class AnalysisHistoryItem(BaseModel):
    name: str
    score: int
    color: str
    date: Optional[str] = None
    type: str


class DashboardMetrics(BaseModel):
    overall_progress: int
    study_streak: int
    mock_interviews_done: int
    average_interview_score: int
    latest_interview_score: Optional[int] = None
    goals_completed: int
    total_goals: int

    daily_goals: List[DailyGoal]
    line_chart: List[ActivityPoint]
    bar_chart: List[ProgressBreakdown]
    pie_chart: List[CompletionSlice]
    radar_chart: List[SkillScore]
    recent_activity: List[RecentActivity]

    subject_completion: List[SubjectCompletion]
    domain_completion: List[DomainCompletion]

    interview_history: List[InterviewHistoryItem]
    analysis_history: List[AnalysisHistoryItem]
