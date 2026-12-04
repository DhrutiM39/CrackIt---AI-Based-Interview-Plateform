from datetime import datetime
import re
from typing import List, Optional

from pydantic import BaseModel, Field, field_validator

LINKEDIN_PROFILE_PATTERN = re.compile(
    r"^(?:https?://)?(?:www\.)?linkedin\.com/in/[A-Za-z0-9\-_%]+/?(?:\?.*)?$",
    re.IGNORECASE,
)

LINKEDIN_TOS_WARNING = (
    "Automated scraping of LinkedIn profiles violates LinkedIn's Terms of Service. "
    "Submit only your own profile URL or manually pasted profile text."
)


class LinkedInAnalyzeRequest(BaseModel):
    headline: Optional[str] = Field(default=None, max_length=220)
    about: Optional[str] = None
    experience: Optional[str] = None
    skills: Optional[List[str]] = None
    education: Optional[str] = None
    projects: Optional[str] = None
    certifications: Optional[str] = None
    linkedin_url: Optional[str] = None
    profile_text: Optional[str] = None  # Legacy: raw text input

    @field_validator("linkedin_url")
    @classmethod
    def validate_linkedin_url(cls, value: Optional[str]) -> Optional[str]:
        if value is None:
            return None
        cleaned = value.strip()
        if not cleaned:
            return None
        if not LINKEDIN_PROFILE_PATTERN.match(cleaned):
            raise ValueError("linkedin_url must be a valid linkedin.com/in/* profile URL.")
        return cleaned


class LinkedInAnalysisResponse(BaseModel):
    id: Optional[int] = None
    profile_score: float
    headline_score: float
    about_score: float
    experience_score: float
    skills_score: float
    education_score: float
    summary: str
    strengths: List[str]
    weaknesses: List[str]
    missing_sections: List[str]
    keyword_suggestions: List[str]
    improvement_suggestions: List[str]
    tos_warning: str = LINKEDIN_TOS_WARNING
    fallback_used: bool = False
    persisted: bool = True


class LinkedInAnalysisSummary(BaseModel):
    id: int
    linkedin_url: Optional[str] = None
    analysis_score: Optional[float] = None
    analyzed_at: Optional[datetime] = None
