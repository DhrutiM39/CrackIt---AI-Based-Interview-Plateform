from fastapi import APIRouter, Depends, HTTPException, status
from typing import List
import logging

from app.core.pagination import PaginationParams, get_pagination, paginate_items
from app.core.rate_limit import AI_REQUESTS_PER_MINUTE, rate_limit
from app.core.security import get_current_user, require_verified_user
from app.database.supabase import supabase
from app.services.ai_logging import log_ai_call
from app.services.quota_service import enforce_quiz_topic_daily_quota
from app.schemas.prep import (
    DomainResponse, DomainDetailResponse, QuestionResponse, 
    SubmitAnswerRequest, SubmitAnswerResponse
)

router = APIRouter(prefix="/domains", tags=["Domains"])
logger = logging.getLogger(__name__)

DOMAIN_ID_ALIASES = {
    "web": "Full Stack Development",
    "ai": "AI & Machine Learning",
    "ds": "Data Science",
    "cloud": "Cloud Computing",
    "cyber": "Cyber Security",
    "devops": "DevOps",
    "mobile": "Mobile App Development",
    "test": "Software Testing",
}


@router.get("", response_model=List[DomainResponse])
async def get_domains(
    pagination: PaginationParams = Depends(get_pagination),
    current_user: dict = Depends(get_current_user),
):
    try:
        user_id = current_user["sub"]
        
        # 1. Fetch all domains
        domains_res = supabase.table("domains").select("*").execute()
        domains = domains_res.data
        
        if not domains:
            return []
            
        # 2. Fetch all user progress for domains
        progress_res = supabase.table("user_domain_progress").select("*").eq("user_id", user_id).execute()
        progress_dict = {p["domain_id"]: p for p in progress_res.data}
        
        # 3. Compile the response
        result = []
        for d in domains:
            did = d["id"]
            p = progress_dict.get(did, {})
            result.append(DomainResponse(
                id=did,
                domain_name=d["domain_name"],
                icon=d.get("icon"),
                progress=float(p.get("completion_percentage", 0.0)),
                total_topics=p.get("total_questions", 0), 
                done_topics=p.get("completed_questions", 0),
                streak=p.get("streak", 0)
            ))
            
        return paginate_items(result, pagination.limit, pagination.offset)
    except Exception as e:
        logger.error(f"Error fetching domains: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@router.post("/{domain_id}/explore")
async def mark_domain_explored(domain_id: str, current_user: dict = Depends(get_current_user)):
    """Persist that the current user started exploring a domain."""
    try:
        user_id = current_user["sub"]

        try:
            numeric_domain_id = int(domain_id)
        except ValueError:
            domain_name = DOMAIN_ID_ALIASES.get(domain_id.casefold())
            if domain_name is None:
                raise HTTPException(status_code=404, detail="Domain not found")
            domain_res = (
                supabase.table("domains")
                .select("id")
                .eq("domain_name", domain_name)
                .execute()
            )
        else:
            domain_res = (
                supabase.table("domains")
                .select("id")
                .eq("id", numeric_domain_id)
                .execute()
            )

        if not domain_res.data:
            raise HTTPException(status_code=404, detail="Domain not found")
        resolved_domain_id = domain_res.data[0]["id"]

        existing_res = (
            supabase.table("user_domain_progress")
            .select("completed_questions,total_questions,completion_percentage,streak")
            .eq("user_id", user_id)
            .eq("domain_id", resolved_domain_id)
            .execute()
        )
        existing = existing_res.data[0] if existing_res.data else {}
        progress = max(float(existing.get("completion_percentage") or 0), 5.0)

        supabase.table("user_domain_progress").upsert({
            "user_id": user_id,
            "domain_id": resolved_domain_id,
            "completed_questions": int(existing.get("completed_questions") or 0),
            "total_questions": int(existing.get("total_questions") or 0),
            "completion_percentage": progress,
            "streak": int(existing.get("streak") or 0),
        }, on_conflict="user_id,domain_id").execute()

        return {"domain_id": resolved_domain_id, "progress": progress}
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Error saving explored domain: %s", e)
        raise HTTPException(status_code=500, detail="Could not save domain progress") from e


@router.get("/{domain_id}", response_model=DomainDetailResponse)
async def get_domain_detail(domain_id: int, current_user: dict = Depends(get_current_user)):
    try:
        user_id = current_user["sub"]
        
        # Fetch domain
        domain_res = supabase.table("domains").select("*").eq("id", domain_id).execute()
        if not domain_res.data:
            raise HTTPException(status_code=404, detail="Domain not found")
        domain = domain_res.data[0]
        
        # Fetch progress
        progress_res = supabase.table("user_domain_progress").select("*").eq("user_id", user_id).eq("domain_id", domain_id).execute()
        p = progress_res.data[0] if progress_res.data else {}
        
        # Fetch topics
        topics_res = supabase.table("domain_topics").select("*").eq("domain_id", domain_id).execute()
        topics = topics_res.data
        
        topic_ids = [t["id"] for t in topics]
        question_rows = supabase.table("domain_questions").select("id, topic_id").in_("topic_id", topic_ids).execute().data if topic_ids else []
        progress_rows = supabase.table("user_domain_question_progress").select("question_id, completed").eq("user_id", user_id).in_("question_id", [q["id"] for q in question_rows]).execute().data if question_rows else []
        completed_ids = {p["question_id"] for p in progress_rows if p.get("completed")}
        question_count_by_topic = {topic_id: 0 for topic_id in topic_ids}
        completed_count_by_topic = {topic_id: 0 for topic_id in topic_ids}
        for question in question_rows:
            question_count_by_topic[question["topic_id"]] += 1
            if question["id"] in completed_ids:
                completed_count_by_topic[question["topic_id"]] += 1

        topics_with_status = []
        for t in topics:
            total = question_count_by_topic[t["id"]]
            completed = completed_count_by_topic[t["id"]]
            topics_with_status.append({
                "id": t["id"],
                "name": t["topic_name"],
                "done": total > 0 and completed == total,
                "q": total,
                "current": total > 0 and completed < total
            })
            
        return DomainDetailResponse(
            id=domain["id"],
            domain_name=domain["domain_name"],
            icon=domain.get("icon"),
            progress=float(p.get("completion_percentage", 0.0)),
            total_topics=p.get("total_questions", 0),
            done_topics=p.get("completed_questions", 0),
            streak=p.get("streak", 0),
            topics=topics_with_status
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching domain detail: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@router.get("/{domain_id}/questions", response_model=List[QuestionResponse])
async def get_domain_questions(
    domain_id: int,
    pagination: PaginationParams = Depends(get_pagination),
    current_user: dict = Depends(get_current_user),
):
    try:
        user_id = current_user["sub"]
        
        topics_res = supabase.table("domain_topics").select("id").eq("domain_id", domain_id).execute()
        if not topics_res.data:
            return []
            
        topic_ids = [t["id"] for t in topics_res.data]
        
        questions_res = supabase.table("domain_questions").select("*").in_("topic_id", topic_ids).execute()
        questions = questions_res.data
        
        if not questions:
            return []
            
        question_ids = [q["id"] for q in questions]
        
        progress_res = supabase.table("user_domain_question_progress").select("*").eq("user_id", user_id).in_("question_id", question_ids).execute()
        progress_dict = {p["question_id"]: p for p in progress_res.data}
        
        result = []
        for q in questions:
            qid = q["id"]
            p = progress_dict.get(qid, {})
            result.append(QuestionResponse(
                id=qid,
                question=q["question"],
                difficulty=q.get("difficulty"),
                topic_id=q["topic_id"],
                completed=p.get("completed", False),
                score=p.get("score")
            ))
            
        return paginate_items(result, pagination.limit, pagination.offset)
    except Exception as e:
        logger.error(f"Error fetching domain questions: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@router.post(
    "/questions/{question_id}/answer",
    response_model=SubmitAnswerResponse,
    dependencies=[Depends(rate_limit(AI_REQUESTS_PER_MINUTE, 60, scope="ai_domain_quiz"))],
)
async def submit_domain_question_answer(
    question_id: int,
    payload: SubmitAnswerRequest,
    current_user: dict = Depends(require_verified_user),
):
    try:
        user_id = current_user["sub"]
        
        q_res = supabase.table("domain_questions").select("*").eq("id", question_id).execute()
        if not q_res.data:
            raise HTTPException(status_code=404, detail="Question not found")
        
        question_data = q_res.data[0]
        topic_id = question_data["topic_id"]
        quota_feature = enforce_quiz_topic_daily_quota(
            user_id=user_id,
            topic_scope="domain",
            topic_id=topic_id,
            role=current_user.get("role"),
        )
        
        # Use Gemini AI to evaluate the answer
        try:
            from app.services.gemini_service import gemini_service
            eval_res = gemini_service.evaluate_answer(
                question=question_data.get("question"),
                answer=payload.answer,
                difficulty=question_data.get("difficulty", "Medium")
            )
            score = getattr(eval_res, "overall_score", getattr(eval_res, "score", 0))
            is_correct = score >= 60
            feedback = getattr(eval_res, "feedback_summary", getattr(eval_res, "feedback", ""))
            suggestions = getattr(eval_res, "improvement_suggestions", getattr(eval_res, "suggestions", []))
            if suggestions:
                feedback += " Suggestions: " + "; ".join(suggestions)
        except HTTPException:
            raise
        except Exception as e:
            logger.error("Domain answer evaluation failed: %s", e)
            raise HTTPException(status_code=502, detail="AI answer evaluation failed. Please retry shortly.") from e
        
        progress_data = {
            "user_id": user_id,
            "question_id": question_id,
            "completed": is_correct,
            "score": score,
            "solved_at": "now()"
        }
        
        existing_res = supabase.table("user_domain_question_progress").select("id").eq("user_id", user_id).eq("question_id", question_id).execute()
        if existing_res.data:
            supabase.table("user_domain_question_progress").update(progress_data).eq("id", existing_res.data[0]["id"]).execute()
        else:
            supabase.table("user_domain_question_progress").insert(progress_data).execute()

        log_ai_call(user_id=user_id, feature_name=quota_feature)

        topic = supabase.table("domain_topics").select("domain_id").eq("id", question_data["topic_id"]).single().execute().data
        domain_id = topic["domain_id"]
        domain_topic_ids = [row["id"] for row in supabase.table("domain_topics").select("id").eq("domain_id", domain_id).execute().data or []]
        domain_questions = supabase.table("domain_questions").select("id").in_("topic_id", domain_topic_ids).execute().data if domain_topic_ids else []
        domain_question_ids = [row["id"] for row in domain_questions]
        domain_progress = supabase.table("user_domain_question_progress").select("question_id, completed").eq("user_id", user_id).in_("question_id", domain_question_ids).execute().data if domain_question_ids else []
        completed_count = sum(1 for row in domain_progress if row.get("completed"))
        total_count = len(domain_question_ids)
        previous_progress_res = (
            supabase.table("user_domain_progress")
            .select("completion_percentage")
            .eq("user_id", user_id)
            .eq("domain_id", domain_id)
            .execute()
        )
        started_floor = 5.0 if previous_progress_res.data and float(previous_progress_res.data[0].get("completion_percentage") or 0) > 0 else 0.0
        supabase.table("user_domain_progress").upsert({
            "user_id": user_id,
            "domain_id": domain_id,
            "completed_questions": completed_count,
            "total_questions": total_count,
            "completion_percentage": max(
                started_floor,
                round((completed_count / total_count) * 100, 2) if total_count else 0,
            ),
        }, on_conflict="user_id,domain_id").execute()
            
        return SubmitAnswerResponse(
            is_correct=is_correct,
            score=score,
            feedback=feedback,
            correct_answer=question_data.get("answer"),
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error submitting domain answer: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")
