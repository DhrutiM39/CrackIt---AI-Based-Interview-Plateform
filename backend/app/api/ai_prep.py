from fastapi import APIRouter, Depends, HTTPException, status
import logging

from app.core.rate_limit import AI_REQUESTS_PER_MINUTE, rate_limit
from app.core.security import require_verified_user
from app.services.gemini_service import gemini_service
from app.schemas.prep import GenerateQuestionsRequest, GeneratedQuestionList

router = APIRouter(prefix="/questions", tags=["AI Generation"])
logger = logging.getLogger(__name__)

@router.post(
    "/generate",
    response_model=GeneratedQuestionList,
    dependencies=[Depends(rate_limit(AI_REQUESTS_PER_MINUTE, 60, scope="ai_questions"))],
)
async def generate_questions(
    payload: GenerateQuestionsRequest,
    current_user: dict = Depends(require_verified_user),
):
    try:
        # In a full implementation, you could look up resume_analysis_id to append resume context
        
        result = gemini_service.generate_questions(
            job_role=payload.job_role,
            domain=payload.domain,
            skills=payload.skills,
            difficulty=payload.difficulty,
            number_of_questions=payload.number_of_questions,
            category=payload.category
        )
        
        return result
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error in /generate endpoint: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")
