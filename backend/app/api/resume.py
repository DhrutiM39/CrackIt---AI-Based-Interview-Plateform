import io
from typing import Optional

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import StreamingResponse

from app.core.ownership import get_owned_record
from app.core.pagination import PaginationParams, get_pagination, paginate_items
from app.core.rate_limit import AI_REQUESTS_PER_MINUTE, rate_limit
from app.core.security import get_current_user, require_verified_user
from app.database.supabase import supabase
from app.schemas.resume import ResumeAnalysisResponse
from app.services.audit_service import get_client_ip, log_security_event
from app.services.quota_service import enforce_resume_daily_quota
from app.services.resume_service import (
    analyze_with_gemini,
    create_signed_resume_url,
    delete_resume_analysis,
    generate_resume_pdf,
    process_resume_upload,
)

router = APIRouter(
    prefix="/resume",
    tags=["Resume"],
)


@router.post(
    "/upload",
    response_model=ResumeAnalysisResponse,
    dependencies=[Depends(rate_limit(AI_REQUESTS_PER_MINUTE, 60, scope="ai_resume"))],
)
@router.post(
    "/analyze",
    response_model=ResumeAnalysisResponse,
    dependencies=[Depends(rate_limit(AI_REQUESTS_PER_MINUTE, 60, scope="ai_resume"))],
)
async def analyze_resume(
    file: UploadFile = File(...),
    target_role: Optional[str] = Form(None),
    job_description: Optional[str] = Form(None),
    current_user: dict = Depends(require_verified_user),
):
    """Upload a .pdf or .docx resume for ATS scoring and Gemini AI evaluation."""
    user_id = current_user["sub"]
    enforce_resume_daily_quota(user_id, current_user.get("role"))
    result = await process_resume_upload(
        file=file,
        user_id=user_id,
        target_role=target_role,
        job_description=job_description,
    )
    return result


@router.post(
    "/sample",
    response_model=ResumeAnalysisResponse,
    dependencies=[Depends(rate_limit(AI_REQUESTS_PER_MINUTE, 60, scope="ai_resume_sample"))],
)
def analyze_sample_resume(
    target_role: Optional[str] = Form(None),
    job_description: Optional[str] = Form(None),
    current_user: dict = Depends(require_verified_user),
):
    """Analyze a sample software engineer resume using Gemini AI (verified auth + rate-limited)."""
    enforce_resume_daily_quota(current_user["sub"], current_user.get("role"))
    sample_text = """
    ALEXANDER CHEN
    San Francisco, CA • alex.chen@example.com • linkedin.com/in/alexchen-dev • github.com/alexchen

    SUMMARY
    Full Stack Software Engineer with 3+ years of experience building high-scale distributed web applications.
    Specialized in React, TypeScript, Node.js, Python, PostgreSQL, and cloud deployments on AWS. Passionate about system design and automated CI/CD.

    TECHNICAL SKILLS
    • Languages: TypeScript, JavaScript, Python, SQL, Go (Basic)
    • Frontend: React, Next.js, Redux Toolkit, Tailwind CSS, HTML5/CSS3
    • Backend: Node.js, Express, FastAPI, Django, REST APIs, GraphQL
    • Databases: PostgreSQL, MongoDB, Redis, Supabase
    • DevOps & Cloud: AWS (EC2, S3, Lambda), Docker, Kubernetes, GitHub Actions, CI/CD

    WORK EXPERIENCE
    Software Engineer | Nexus Cloud Systems | June 2023 - Present
    • Engineered real-time collaborative workspace using React, TypeScript, and WebSockets, serving 120,000+ daily active users.
    • Architected microservices with FastAPI and PostgreSQL, reducing API endpoint p99 response times from 450ms to 110ms.
    • Automated CI/CD pipelines via GitHub Actions and Docker, reducing production deployment failure rates by 40%.
    • Implemented Redis caching tier for frequent queries, decreasing primary database CPU utilization by 35%.

    Junior Full Stack Developer | BrightPath Digital | Aug 2021 - May 2023
    • Developed 15+ responsive web features using Next.js and Tailwind CSS, increasing mobile user retention by 22%.
    • Integrated Stripe payment gateway and webhook reconciliation processing over $1.5M in quarterly transactions.
    • Authored unit and integration test suites using Jest and React Testing Library, achieving 88% overall code coverage.

    PROJECTS
    AI-Powered Code Assistant (Open Source) | github.com/alexchen/ai-code-assist
    • Built a VS Code extension and FastAPI backend using LLMs to automatically generate docstrings and unit tests.
    • Gathered 1,400+ GitHub stars and 20,000+ downloads on the VS Code marketplace.

    EDUCATION
    Bachelor of Science in Computer Science
    University of California, Berkeley | 2017 - 2021
    """
    analysis = analyze_with_gemini(sample_text, target_role=target_role, job_description=job_description)
    return {
        "success": True,
        "resume_id": None,
        "ats_score": analysis.get("ats_score"),
        "overall_score": analysis.get("overall_score"),
        "ai_feedback": analysis.get("summary_feedback"),
        "full_analysis": analysis,
        "persisted": False,
        "message": "Sample resume evaluated by Gemini AI",
    }


@router.get("/analyses")
async def get_resume_analyses(
    pagination: PaginationParams = Depends(get_pagination),
    current_user: dict = Depends(get_current_user),
):
    try:
        response = (
            supabase.table("resume_analysis")
            .select("id, uploaded_at, ats_score, ai_feedback")
            .eq("user_id", current_user["sub"])
            .order("uploaded_at", desc=True)
            .execute()
        )
        return paginate_items(response.data or [], pagination.limit, pagination.offset)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/analyses/{analysis_id}")
async def get_resume_analysis(analysis_id: int, current_user: dict = Depends(get_current_user)):
    try:
        row = get_owned_record(
            "resume_analysis",
            analysis_id,
            current_user["sub"],
            not_found_detail="Analysis not found",
            client=supabase,
        )
        signed_url = create_signed_resume_url(row.get("resume_file_url"))
        if signed_url:
            row["signed_url"] = signed_url
            row["resume_file_url"] = signed_url
        return row
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/analyses/{analysis_id}/pdf", response_class=StreamingResponse)
async def download_resume_pdf(
    analysis_id: int,
    request: Request,
    current_user: dict = Depends(get_current_user),
):
    """Download a stored resume analysis report as a PDF."""
    row = get_owned_record(
        "resume_analysis",
        analysis_id,
        current_user["sub"],
        not_found_detail="Analysis not found",
        client=supabase,
    )
    pdf_bytes = generate_resume_pdf(row)
    log_security_event(
        "resume_report_export",
        user_id=current_user["sub"],
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
        resource_type="resume_analysis",
        resource_id=str(analysis_id),
    )
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="crackit_resume_{analysis_id}.pdf"',
            "Content-Length": str(len(pdf_bytes)),
        },
    )


@router.delete("/{resume_id}")
async def delete_resume(
    resume_id: int,
    request: Request,
    current_user: dict = Depends(get_current_user),
):
    """Delete a stored resume analysis owned by the current user and log the action."""
    user_id = current_user["sub"]
    result = delete_resume_analysis(resume_id=resume_id, user_id=user_id)
    log_security_event(
        "resume_delete",
        user_id=user_id,
        ip_address=get_client_ip(request),
        user_agent=request.headers.get("user-agent"),
        resource_type="resume_analysis",
        resource_id=str(resume_id),
    )
    return result
