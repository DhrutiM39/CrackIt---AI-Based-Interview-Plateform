from typing import List

from fastapi import APIRouter, Depends, status

from app.core.pagination import PaginationParams, get_pagination
from app.core.rate_limit import AI_REQUESTS_PER_MINUTE, rate_limit
from app.core.security import get_current_user, require_verified_user
from app.schemas.roadmap import RoadmapGenerateRequest, RoadmapPatchRequest, RoadmapResponse
from app.services import roadmap_service

router = APIRouter(prefix="/roadmap", tags=["Roadmap"])


@router.post(
    "/generate",
    response_model=RoadmapResponse,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(rate_limit(AI_REQUESTS_PER_MINUTE, 60, scope="ai_roadmap"))],
)
def generate_roadmap(
    body: RoadmapGenerateRequest,
    current_user: dict = Depends(require_verified_user),
):
    return roadmap_service.generate_roadmap(current_user["sub"], body)


@router.get("", response_model=RoadmapResponse)
def get_roadmap(current_user: dict = Depends(get_current_user)):
    return roadmap_service.get_active_roadmap(current_user["sub"])


@router.get("/history", response_model=List[RoadmapResponse])
def list_roadmap_history(
    pagination: PaginationParams = Depends(get_pagination),
    current_user: dict = Depends(get_current_user),
):
    return roadmap_service.list_roadmaps(
        current_user["sub"],
        limit=pagination.limit,
        offset=pagination.offset,
    )


@router.patch("", response_model=RoadmapResponse)
def update_roadmap(
    body: RoadmapPatchRequest,
    current_user: dict = Depends(get_current_user),
):
    return roadmap_service.patch_active_roadmap(current_user["sub"], body)
