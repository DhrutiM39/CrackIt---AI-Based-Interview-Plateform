from datetime import datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, Field


class SkillAssessmentItem(BaseModel):
    skill: str = Field(..., min_length=1, max_length=100)
    current_level: int = Field(..., ge=0, le=100)
    target_level: int = Field(default=80, ge=0, le=100)


class RoadmapGenerateRequest(BaseModel):
    target_role: str = Field(..., min_length=2, max_length=100)
    weeks: int = Field(default=4, ge=1, le=24)
    skills: List[SkillAssessmentItem] = Field(..., min_length=20)
    regenerate: bool = True


class RoadmapPatchRequest(BaseModel):
    roadmap_title: Optional[str] = Field(default=None, min_length=2, max_length=255)
    weeks: Optional[List[Dict[str, Any]]] = None
    item_id: Optional[str] = None
    completed: Optional[bool] = None


class RoadmapResponse(BaseModel):
    id: int
    user_id: str
    roadmap_title: str
    target_role: str
    status: str = "active"
    progress_percentage: float = 0.0
    skill_gaps: List[Dict[str, Any]] = Field(default_factory=list)
    weeks: List[Dict[str, Any]] = Field(default_factory=list)
    completed_items: List[str] = Field(default_factory=list)
    fallback_used: bool = False
    created_at: Optional[datetime] = None
