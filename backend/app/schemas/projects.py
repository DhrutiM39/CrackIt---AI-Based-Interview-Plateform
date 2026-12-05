from datetime import datetime
from typing import Dict, List, Optional

from pydantic import BaseModel, Field


class ProjectAnalyzeRequest(BaseModel):
    project_name: str = Field(..., min_length=3, max_length=100)
    description: str = Field(..., min_length=50, max_length=3000)
    technologies: List[str] = Field(default_factory=list)
    github_url: Optional[str] = None
    live_url: Optional[str] = None
    role: Optional[str] = None
    features: Optional[str] = None
    challenges: Optional[str] = None


class ProjectAnalysisResponse(BaseModel):
    id: Optional[int] = None
    project_id: Optional[int] = None
    overall_score: float
    technical_quality: float
    complexity_score: float
    resume_value: float
    summary: str
    strengths: List[str]
    weaknesses: List[str]
    missing_features: List[str]
    interview_questions: List[str]
    suggested_improvements: List[str]
    detected_technologies: List[str] = Field(default_factory=list)
    language_breakdown: Dict[str, float] = Field(default_factory=dict)
    manifest_files_detected: List[str] = Field(default_factory=list)
    github_fallback_used: bool = False
    fallback_used: bool = False
    persisted: bool = True


class ProjectSummary(BaseModel):
    id: int
    project_title: str
    description: Optional[str] = None
    github_url: Optional[str] = None
    created_at: Optional[datetime] = None
    analysis: Optional[dict] = None
