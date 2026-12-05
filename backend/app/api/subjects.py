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
    BookmarkResponse,
    QuestionResponse,
    SubjectDetailResponse,
    SubjectProgress,
    SubjectResponse,
    SubmitAnswerRequest,
    SubmitAnswerResponse,
)

router = APIRouter(prefix="/subjects", tags=["Subjects"])
logger = logging.getLogger(__name__)

@router.get("", response_model=List[SubjectResponse])
async def get_subjects(
    pagination: PaginationParams = Depends(get_pagination),
    current_user: dict = Depends(get_current_user),
):
    try:
        user_id = current_user["sub"]
        
        # 1. Fetch all subjects
        subjects_res = supabase.table("subjects").select("*").execute()
        subjects = subjects_res.data
        
        if not subjects:
            return []
            
        # 2. Fetch all user progress for subjects
        progress_res = supabase.table("user_subject_progress").select("*").eq("user_id", user_id).execute()
        progress_dict = {p["subject_id"]: p for p in progress_res.data}
        
        # 3. Compile the response
        result = []
        for s in subjects:
            sid = s["id"]
            p = progress_dict.get(sid, {})
            result.append(SubjectResponse(
                id=sid,
                subject_name=s["subject_name"],
                icon=s.get("icon"),
                difficulty=s.get("difficulty"),
                tags=s.get("tags", []),
                progress=float(p.get("completion_percentage", 0.0)),
                total_topics=p.get("total_questions", 0), # using total_questions to track topic/questions count
                done_topics=p.get("completed_questions", 0),
                streak=p.get("streak", 0)
            ))
            
        return paginate_items(result, pagination.limit, pagination.offset)
    except Exception as e:
        logger.error(f"Error fetching subjects: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@router.get("/bookmarks", response_model=List[BookmarkResponse])
async def list_subject_bookmarks(
    pagination: PaginationParams = Depends(get_pagination),
    current_user: dict = Depends(get_current_user),
):
    """List paginated bookmarked subject questions for the current user."""
    user_id = current_user["sub"]
    rows = (
        supabase.table("ai_logs")
        .select("prompt, created_at")
        .eq("user_id", user_id)
        .eq("feature_name", "subject_bookmark")
        .order("created_at", desc=True)
        .execute()
        .data
        or []
    )
    q_ids: list[int] = []
    for row in rows:
        raw = str(row.get("prompt") or "")
        if raw.startswith("question_id:"):
            try:
                qid = int(raw.split(":", 1)[1])
                if qid not in q_ids:
                    q_ids.append(qid)
            except ValueError:
                pass
    if not q_ids:
        return []
    questions = supabase.table("questions").select("id, question, difficulty, topic_id").in_("id", q_ids).execute().data or []
    q_map = {q["id"]: q for q in questions}
    bookmarks = [
        BookmarkResponse(
            question_id=qid,
            bookmarked=True,
            question=q_map.get(qid, {}).get("question"),
            difficulty=q_map.get(qid, {}).get("difficulty"),
            topic_id=q_map.get(qid, {}).get("topic_id"),
        )
        for qid in q_ids
        if qid in q_map
    ]
    return paginate_items(bookmarks, pagination.limit, pagination.offset)


@router.post("/questions/{question_id}/bookmark", response_model=BookmarkResponse)
async def add_subject_bookmark(question_id: int, current_user: dict = Depends(get_current_user)):
    """Bookmark a subject question."""
    user_id = current_user["sub"]
    q_res = supabase.table("questions").select("id, question, difficulty, topic_id").eq("id", question_id).execute()
    if not q_res.data:
        raise HTTPException(status_code=404, detail="Question not found")
    marker = f"question_id:{question_id}"
    existing = (
        supabase.table("ai_logs")
        .select("id")
        .eq("user_id", user_id)
        .eq("feature_name", "subject_bookmark")
        .eq("prompt", marker)
        .execute()
    )
    if not existing.data:
        ins = supabase.table("ai_logs").insert({
            "user_id": user_id,
            "feature_name": "subject_bookmark",
            "prompt": marker,
            "model_name": "bookmark",
        }).execute()
        if not ins.data:
            raise HTTPException(status_code=500, detail="Failed to save bookmark.")
    q = q_res.data[0]
    return BookmarkResponse(
        question_id=question_id,
        bookmarked=True,
        question=q.get("question"),
        difficulty=q.get("difficulty"),
        topic_id=q.get("topic_id"),
    )


@router.delete("/questions/{question_id}/bookmark")
async def remove_subject_bookmark(question_id: int, current_user: dict = Depends(get_current_user)):
    """Remove a subject question bookmark."""
    user_id = current_user["sub"]
    supabase.table("ai_logs").delete().eq("user_id", user_id).eq("feature_name", "subject_bookmark").eq("prompt", f"question_id:{question_id}").execute()
    return {"question_id": question_id, "bookmarked": False}


@router.get("/{subject_id}", response_model=SubjectDetailResponse)
async def get_subject_detail(subject_id: int, current_user: dict = Depends(get_current_user)):
    try:
        user_id = current_user["sub"]
        
        # Fetch subject
        subject_res = supabase.table("subjects").select("*").eq("id", subject_id).execute()
        if not subject_res.data:
            raise HTTPException(status_code=404, detail="Subject not found")
        subject = subject_res.data[0]
        
        # Fetch progress
        progress_res = supabase.table("user_subject_progress").select("*").eq("user_id", user_id).eq("subject_id", subject_id).execute()
        p = progress_res.data[0] if progress_res.data else {}
        
        # Fetch topics
        topics_res = supabase.table("topics").select("*").eq("subject_id", subject_id).execute()
        topics = topics_res.data
        
        # We would typically need to fetch completed status per topic based on user_question_progress,
        # but for simplicity we'll just mock the topic completion state or calculate it simply
        topic_ids = [t["id"] for t in topics]
        question_rows = supabase.table("questions").select("id, topic_id").in_("topic_id", topic_ids).execute().data if topic_ids else []
        progress_rows = supabase.table("user_question_progress").select("question_id, completed").eq("user_id", user_id).in_("question_id", [q["id"] for q in question_rows]).execute().data if question_rows else []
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
            
        return SubjectDetailResponse(
            id=subject["id"],
            subject_name=subject["subject_name"],
            icon=subject.get("icon"),
            difficulty=subject.get("difficulty"),
            tags=subject.get("tags", []),
            progress=float(p.get("completion_percentage", 0.0)),
            total_topics=p.get("total_questions", 0),
            done_topics=p.get("completed_questions", 0),
            streak=p.get("streak", 0),
            topics=topics_with_status
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error fetching subject detail: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@router.get("/{subject_id}/questions", response_model=List[QuestionResponse])
async def get_subject_questions(
    subject_id: int,
    pagination: PaginationParams = Depends(get_pagination),
    current_user: dict = Depends(get_current_user),
):
    try:
        user_id = current_user["sub"]
        
        # 1. Get all topics for this subject
        topics_res = supabase.table("topics").select("id").eq("subject_id", subject_id).execute()
        if not topics_res.data:
            return []
            
        topic_ids = [t["id"] for t in topics_res.data]
        
        # 2. Get questions for these topics
        questions_res = supabase.table("questions").select("*").in_("topic_id", topic_ids).execute()
        questions = questions_res.data
        
        if not questions:
            return []
            
        question_ids = [q["id"] for q in questions]
        
        # 3. Get user progress on these questions
        progress_res = supabase.table("user_question_progress").select("*").eq("user_id", user_id).in_("question_id", question_ids).execute()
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
                question_type=q.get("question_type") or "Theory",
                options=q.get("options") or [],
                completed=p.get("completed", False),
                score=p.get("score")
            ))
            
        return paginate_items(result, pagination.limit, pagination.offset)
    except Exception as e:
        logger.error(f"Error fetching questions: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")


@router.post(
    "/questions/{question_id}/answer",
    response_model=SubmitAnswerResponse,
    dependencies=[Depends(rate_limit(AI_REQUESTS_PER_MINUTE, 60, scope="ai_subject_quiz"))],
)
async def submit_question_answer(
    question_id: int,
    payload: SubmitAnswerRequest,
    current_user: dict = Depends(require_verified_user),
):
    try:
        user_id = current_user["sub"]
        
        # 1. Verify question exists and get answer
        q_res = supabase.table("questions").select("*").eq("id", question_id).execute()
        if not q_res.data:
            raise HTTPException(status_code=404, detail="Question not found")

        topic_id = q_res.data[0]["topic_id"]
        quota_feature = enforce_quiz_topic_daily_quota(
            user_id=user_id,
            topic_scope="subject",
            topic_id=topic_id,
            role=current_user.get("role"),
        )
        
        # In a real scenario, we might use AI to evaluate the answer. 
        # Use Gemini AI to evaluate the answer
        try:
            from app.services.gemini_service import gemini_service
            eval_res = gemini_service.evaluate_answer(
                question=q_res.data[0]["question"],
                answer=payload.answer,
                difficulty=q_res.data[0].get("difficulty", "Medium")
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
            logger.error("Subject answer evaluation failed: %s", e)
            raise HTTPException(status_code=502, detail="AI answer evaluation failed. Please retry shortly.") from e
        
        # 2. Upsert user_question_progress
        progress_data = {
            "user_id": user_id,
            "question_id": question_id,
            "completed": is_correct,
            "score": score,
            "solved_at": "now()"
        }
        
        # Check if exists first
        existing_res = supabase.table("user_question_progress").select("id").eq("user_id", user_id).eq("question_id", question_id).execute()
        if existing_res.data:
            supabase.table("user_question_progress").update(progress_data).eq("id", existing_res.data[0]["id"]).execute()
        else:
            supabase.table("user_question_progress").insert(progress_data).execute()

        log_ai_call(user_id=user_id, feature_name=quota_feature)

        topic = supabase.table("topics").select("subject_id").eq("id", q_res.data[0]["topic_id"]).single().execute().data
        subject_id = topic["subject_id"]
        subject_topic_ids = [row["id"] for row in supabase.table("topics").select("id").eq("subject_id", subject_id).execute().data or []]
        subject_questions = supabase.table("questions").select("id").in_("topic_id", subject_topic_ids).execute().data if subject_topic_ids else []
        subject_question_ids = [row["id"] for row in subject_questions]
        subject_progress = supabase.table("user_question_progress").select("question_id, completed").eq("user_id", user_id).in_("question_id", subject_question_ids).execute().data if subject_question_ids else []
        completed_count = sum(1 for row in subject_progress if row.get("completed"))
        total_count = len(subject_question_ids)
        supabase.table("user_subject_progress").upsert({
            "user_id": user_id,
            "subject_id": subject_id,
            "completed_questions": completed_count,
            "total_questions": total_count,
            "completion_percentage": round((completed_count / total_count) * 100, 2) if total_count else 0,
        }, on_conflict="user_id,subject_id").execute()
            
        return SubmitAnswerResponse(
            is_correct=is_correct,
            score=score,
            feedback=feedback,
            correct_answer=q_res.data[0].get("answer"),
        )
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error submitting answer: {e}")
        raise HTTPException(status_code=500, detail="Internal server error")
