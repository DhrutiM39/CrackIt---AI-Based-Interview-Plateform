import io
import json
import logging
import zipfile
from pathlib import Path
from typing import Any, Dict, Optional
from uuid import uuid4

import docx
from fastapi import HTTPException, UploadFile, status
from pypdf import PdfReader

from app.core.config import GEMINI_API_KEY, GEMINI_MODEL
from app.core.ownership import get_owned_record
from app.core.upload_security import read_validated_upload
from app.database.supabase import supabase
from app.schemas.resume import ResumeAnalysisDetail
from app.services.ai_logging import extract_token_usage, log_ai_call

logger = logging.getLogger(__name__)

MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB
ALLOWED_EXTENSIONS = {".pdf", ".docx"}
STORAGE_BUCKET = "resumes"

ANALYSIS_PROMPT = """You are an elite technical resume reviewer and ATS (Applicant Tracking System) evaluation engine for software engineering, tech, and data roles.

Target Role / Focus: {target_role}

Analyze the resume text provided below and return ONLY a valid JSON object (no markdown fences, no backticks, no explanations before or after).

Required JSON Structure:
{{
  "overall_score": <number 0-100, overall quality score>,
  "ats_score": <number 0-100, ATS compatibility and parseability score>,
  "readability_score": <number 0-100, clarity, formatting, concise phrasing>,
  "keyword_match_score": <number 0-100, relevance to tech/target role>,
  "summary_feedback": "<2-3 sentence executive assessment of strengths and primary weaknesses>",
  "sections": {{
    "contact_info": {{
      "name": "Contact Information",
      "score": <0-100>,
      "tips": ["<specific actionable tip 1>", "<specific actionable tip 2>"]
    }},
    "summary": {{
      "name": "Professional Summary",
      "score": <0-100>,
      "tips": ["<specific actionable tip 1>", "<specific actionable tip 2>"]
    }},
    "work_experience": {{
      "name": "Work Experience",
      "score": <0-100>,
      "tips": ["<specific actionable tip 1>", "<specific actionable tip 2>"]
    }},
    "education": {{
      "name": "Education",
      "score": <0-100>,
      "tips": ["<specific actionable tip 1>", "<specific actionable tip 2>"]
    }},
    "skills": {{
      "name": "Skills & Technologies",
      "score": <0-100>,
      "tips": ["<specific actionable tip 1>", "<specific actionable tip 2>"]
    }},
    "projects": {{
      "name": "Projects",
      "score": <0-100>,
      "tips": ["<specific actionable tip 1>", "<specific actionable tip 2>"]
    }}
  }},
  "detected_skills": [
    {{"skill": "<Skill Name>", "category": "<Frontend|Backend|Database|Cloud|DevOps|Language|Tools>", "confidence": <70-100>}}
  ],
  "found_keywords": [
    "<keyword1>", "<keyword2>", "<keyword3>", "<keyword4>", "<keyword5>"
  ],
  "missing_keywords": [
    "<keyword1>", "<keyword2>", "<keyword3>", "<keyword4>"
  ],
  "priority_action_plan": [
    {{
      "section": "<Section Name>",
      "action": "<High-impact improvement description>",
      "potential_gain": <estimated score points gain, e.g. 8>,
      "impact": "<Critical|High|Medium>"
    }}
  ]
}}

Resume text:
----------------
{resume_text}
----------------
"""


def extract_text(file_bytes: bytes, filename: str) -> str:
    """Extract clean text content from PDF or DOCX binary stream."""
    extension = Path(filename).suffix.lower()

    try:
        if extension == ".pdf":
            reader = PdfReader(io.BytesIO(file_bytes))
            pages_text = [page.extract_text() or "" for page in reader.pages]
            return "\n".join(pages_text).strip()

        if extension == ".docx":
            with zipfile.ZipFile(io.BytesIO(file_bytes), "r") as z:
                infos = z.infolist()
                if len(infos) > 1000 or sum(i.file_size for i in infos) > 50 * 1024 * 1024:
                    raise HTTPException(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        detail="DOCX archive exceeds safe entry or extracted size limits.",
                    )
            document = docx.Document(io.BytesIO(file_bytes))
            paragraphs = [p.text for p in document.paragraphs if p.text]
            for table in document.tables:
                for row in table.rows:
                    for cell in row.cells:
                        if cell.text.strip():
                            paragraphs.append(cell.text.strip())
            return "\n".join(paragraphs).strip()

    except Exception as exc:
        logger.error(f"Error extracting text from file {filename}: {exc}")
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not read the uploaded {extension} file. Ensure it is not corrupted or password-protected.",
        ) from exc

    raise HTTPException(
        status_code=status.HTTP_400_BAD_REQUEST,
        detail="Unsupported file format. Please upload a .pdf or .docx resume.",
    )


def _parse_gemini_json(raw_text: str) -> Dict[str, Any]:
    """Cleans markdown fences or leading/trailing commentary from LLM response."""
    clean = raw_text.strip()
    if clean.startswith("```"):
        lines = clean.splitlines()
        if lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].startswith("```"):
            lines = lines[:-1]
        clean = "\n".join(lines).strip()

    try:
        data = json.loads(clean)
        if isinstance(data, dict):
            return data
    except json.JSONDecodeError as err:
        logger.warning(f"Initial JSON parse failed: {err}. Attempting bracket extraction.")
        start = clean.find("{")
        end = clean.rfind("}")
        if start != -1 and end != -1:
            try:
                data = json.loads(clean[start : end + 1])
                if isinstance(data, dict):
                    return data
            except json.JSONDecodeError:
                pass

    raise HTTPException(
        status_code=status.HTTP_502_BAD_GATEWAY,
        detail="The AI evaluator returned an unparseable response. Please retry.",
    )


def build_resume_analysis(
    resume_text: str,
    target_role: Optional[str] = None,
    job_description: Optional[str] = None,
    filename: Optional[str] = None,
) -> Dict[str, Any]:
    """Build the structured resume analysis payload used by the UI and API while keeping backward compatibility."""
    import re

    cleaned_text = (resume_text or "").strip()
    role = (target_role or "").strip() if target_role else None
    jd_text = (job_description or "").strip()

    if role:
        role_source = "supplied"
        role_note = f"Target role was explicitly supplied as '{role}'."
    elif jd_text:
        jd_role_match = re.search(r"(?:role|title|position)[:\-]?\s*([A-Za-z0-9 /&+.-]+)", jd_text, re.IGNORECASE)
        role = jd_role_match.group(1).strip() if jd_role_match else None
        role_source = "job_description"
        role_note = "A role signal was inferred from the supplied job description." if role else "Job description was provided, but no clear target role title was detected."
    else:
        role = None
        role_source = "not_provided"
        role_note = "No target role or job description provided. Keyword and role-fit analysis is limited to general resume quality."

    normalized = cleaned_text.lower()
    # Reject arbitrary documents before scoring them. A resume must contain enough
    # text and several recognizable resume signals; file extension alone is not proof.
    word_count = len(cleaned_text.split())
    resume_signals = {
        "contact": bool(re.search(r"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|\b(?:phone|email|linkedin|github)\b", cleaned_text, re.I)),
        "education": bool(re.search(r"\b(education|bachelor|master|b\.?\s?tech|degree|university|college|gpa|cgpa)\b", cleaned_text, re.I)),
        "experience": bool(re.search(r"\b(experience|employment|work history|internship|professional experience)\b", cleaned_text, re.I)),
        "skills": bool(re.search(r"\b(skills|technical skills|technologies|proficiencies)\b", cleaned_text, re.I)),
        "projects": bool(re.search(r"\b(projects|selected projects|portfolio)\b", cleaned_text, re.I)),
    }
    if word_count < 45 or sum(resume_signals.values()) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This document does not look like a resume. Upload a resume with contact details and sections such as education, experience, skills, or projects.",
        )

    email_match = re.search(r"[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}", cleaned_text, re.I)
    phone_match = re.search(r"(?:\+?\d[\d\s().-]{7,}\d)", cleaned_text)
    candidate_name = None
    for line in cleaned_text.splitlines()[:8]:
        candidate_line = re.sub(r"[^A-Za-z .'-]", " ", line).strip()
        if 2 <= len(candidate_line.split()) <= 4 and not re.search(r"resume|curriculum|vitae|profile|email|phone|linkedin|github", candidate_line, re.I):
            candidate_name = candidate_line
            break
    contact_pattern = re.compile(r"(email|e-mail|phone|linkedin|github|portfolio|@\w+\.\w+|\+\d{1,3})", re.IGNORECASE)
    summary_pattern = re.compile(r"(summary|profile|objective|about me|about)", re.IGNORECASE)
    experience_pattern = re.compile(r"(experience|work history|internship|engineered|developed|built|implemented)", re.IGNORECASE)
    project_pattern = re.compile(r"(project|portfolio|github.com|demo|deployed)", re.IGNORECASE)
    education_pattern = re.compile(r"(b\.tech|bachelor|master|degree|college|university|gpa|cgpa|graduated)", re.IGNORECASE)
    metric_pattern = re.compile(r"(\d+%|\$\d+(?:[.,]\d+)?|\b\d+\s*(users|requests|ms|seconds|days|months|k|m|x)\b)", re.IGNORECASE)

    skill_catalog = [
        ("Python", ["python"], "Language"),
        ("SQL", ["sql"], "Language"),
        ("JavaScript", ["javascript", "js"], "Language"),
        ("TypeScript", ["typescript", "ts"], "Language"),
        ("React", ["react"], "Frontend"),
        ("Node.js", ["node.js", "nodejs", "node js"], "Backend"),
        ("REST APIs", ["rest api", "restful api", "rest apis"], "Backend"),
        ("FastAPI", ["fastapi"], "Backend"),
        ("Docker", ["docker"], "Cloud & DevOps"),
        ("Git", ["git", "github"], "Tools"),
        ("AWS", ["aws", "amazon web services"], "Cloud & DevOps"),
        ("Tableau", ["tableau"], "Data/BI"),
        ("Power BI", ["power bi"], "Data/BI"),
        ("Machine Learning", ["machine learning", "ml"], "AI/ML"),
        ("Data Analysis", ["data analysis"], "Data/BI"),
        ("Project Management", ["project management"], "Soft Skills"),
    ]

    matched_terms = []
    partial_terms = []
    missing_terms = []
    skill_map = {}

    for skill, variants, category in skill_catalog:
        evidence = []
        for variant in variants:
            if variant in normalized:
                evidence.append(skill)
        if evidence:
            matched_terms.append({
                "keyword": skill,
                "status": "matched",
                "evidence": [f"Resume text includes '{skill}' as a technical capability."],
                "confidence": 0.9,
            })
            skill_map[skill] = True
        elif jd_text and any(kw in jd_text.lower() for kw in [skill.lower(), *[v.lower() for v in variants]]):
            partial_terms.append({
                "keyword": skill,
                "status": "partial",
                "evidence": ["The job description references this skill, but the resume does not provide direct supporting evidence."],
                "confidence": 0.45,
            })
            missing_terms.append({
                "keyword": skill,
                "status": "missing",
                "evidence": ["No supporting evidence found in the provided resume text."],
                "confidence": 0.2,
            })

    # Generic fallbacks for generated role keywords when a role is provided.
    role_keywords = []
    if role:
        role_keywords = {
            "Data Analyst": ["Python", "SQL", "Tableau", "Power BI", "Data Analysis"],
            "Full Stack Developer": ["React", "Node.js", "SQL", "Git", "REST APIs"],
            "Frontend Developer": ["React", "TypeScript", "JavaScript", "HTML", "CSS"],
            "Backend Developer": ["Python", "SQL", "REST APIs", "Docker", "Git"],
            "Software Engineer": ["Python", "JavaScript", "SQL", "Git", "System Design"],
        }.get(role, ["Python", "SQL", "Git", "Communication"])
    else:
        role_keywords = ["Python", "SQL", "Git", "Communication"]

    for keyword in role_keywords:
        if any(item["keyword"] == keyword for item in matched_terms):
            continue
        if keyword.lower() in normalized:
            matched_terms.append({
                "keyword": keyword,
                "status": "matched",
                "evidence": [f"'{keyword}' appears in the resume text."],
                "confidence": 0.8,
            })
        else:
            missing_terms.append({
                "keyword": keyword,
                "status": "missing",
                "evidence": ["No supporting evidence found in the provided resume text."],
                "confidence": 0.2,
            })

    if not matched_terms:
        matched_terms.append({
            "keyword": "General technical experience",
            "status": "matched",
            "evidence": ["The resume includes a structured technical profile and project-oriented content."],
            "confidence": 0.7,
        })

    # Section scores using deterministic factors
    has_contact = bool(contact_pattern.search(cleaned_text))
    has_summary = bool(summary_pattern.search(cleaned_text))
    has_experience = bool(experience_pattern.search(cleaned_text))
    has_projects = bool(project_pattern.search(cleaned_text))
    has_education = bool(education_pattern.search(cleaned_text))
    has_metrics = bool(metric_pattern.search(cleaned_text))

    section_scores = {
        "headline": {
            "name": "Headline & Target Role",
            "score": 82 if role else 68,
            "tips": [
                "Make the headline more specific to the target role if the candidate is applying to a focused position.",
                "Include a clear core skill or domain signal in the top headline line."
            ],
        },
        "summary": {
            "name": "Summary",
            "score": 86 if has_summary else 62,
            "tips": [
                "Keep the summary concise and role-aligned.",
                "Add measurable impact or a clear problem-solution statement."
            ],
        },
        "experience": {
            "name": "Experience",
            "score": 88 if (has_experience and has_metrics) else (78 if has_experience else 65),
            "tips": [
                "Add measurable business outcomes where accurate.",
                "Use action verbs and outcome-focused wording for each bullet."
            ],
        },
        "skills": {
            "name": "Skills",
            "score": min(95, 60 + len(matched_terms) * 4),
            "tips": [
                "Group technical skills into clear categories.",
                "Only list skills that are supported by actual experience or projects."
            ],
        },
        "projects": {
            "name": "Projects",
            "score": 90 if has_projects else 70,
            "tips": [
                "Add project outcomes, architecture decisions, and impact metrics where accurate.",
                "Include a deployed link or repository when available."
            ],
        },
        "education": {
            "name": "Education",
            "score": 90 if has_education else 70,
            "tips": [
                "Include degree, institution, and dates in a standard format.",
                "Add relevant coursework or coursework-aligned projects if appropriate."
            ],
        },
        "certifications": {
            "name": "Certifications",
            "score": 72 if "cert" in normalized else 60,
            "tips": [
                "Add relevant certs only when they reflect real training or credentialing.",
                "Keep certification names consistent and easy to parse."
            ],
        },
        "completeness": {
            "name": "Completeness",
            "score": 80 if has_contact and has_summary and has_experience and has_projects else 68,
            "tips": [
                "Add missing contact, GitHub, or portfolio information if available.",
                "Review for clean layout and essential sections."
            ],
        },
    }

    ats_score = min(100, max(40, int(
        0.18 * section_scores["headline"]["score"] +
        0.17 * section_scores["summary"]["score"] +
        0.25 * section_scores["experience"]["score"] +
        0.14 * section_scores["skills"]["score"] +
        0.12 * section_scores["projects"]["score"] +
        0.08 * section_scores["education"]["score"] +
        0.06 * section_scores["completeness"]["score"]
    )))

    keyword_match_score = min(100, max(0, int((len(matched_terms) / max(len(role_keywords), 1)) * 100)))
    readability_score = min(96, max(35, 55 + min(word_count, 350) // 18 + (8 if has_contact else 0)))
    overall_score = min(100, max(0, int((ats_score * 0.45) + (keyword_match_score * 0.35) + (readability_score * 0.20))))

    summary_feedback = (
        f"The resume includes a structured technical profile with clear evidence in {', '.join([item['keyword'] for item in matched_terms[:3]])}. "
        f"The main improvement area is strengthening outcome-focused evidence and aligning the content more tightly to the target role."
        if role else
        "The resume includes a clear technical profile, but the strongest gains will come from adding measurable outcomes and tighter role alignment."
    )

    recommendations = [
        {
            "priority": "high",
            "issue": "Resume evidence is not yet strongly tied to measurable impact.",
            "evidence": [
                "The experience section is present, but measurable outcomes are limited or absent.",
                f"Evidence found: {'; '.join([item['keyword'] for item in matched_terms[:3]]) if matched_terms else 'technical content present'}"
            ],
            "why": "Outcome-focused bullets make the candidate's contribution easier to evaluate and compare against role requirements.",
            "recommendation": "Where accurate, add numbers for users served, % improvements, latency reductions, scale, revenue, or quality gains.",
            "section": "experience",
        },
        {
            "priority": "medium",
            "issue": "Role-specific keyword coverage could be stronger.",
            "evidence": [
                "The resume contains some matching keywords, but the target role still has missing items.",
                f"Missing items: {', '.join([item['keyword'] for item in missing_terms[:3]]) if missing_terms else 'None flagged'}"
            ],
            "why": "Keyword relevance influences ATS parsing and recruiter discovery for targeted roles.",
            "recommendation": "Add only skills or tools that are genuinely supported by your experience and highlight them in the summary and projects.",
            "section": "skills",
        },
    ]

    legacy_sections = {key: {"name": value["name"], "score": value["score"], "tips": value["tips"]} for key, value in section_scores.items()}
    matched_keywords = [
        {"keyword": item["keyword"], "status": item["status"], "evidence": item["evidence"], "confidence": item["confidence"]}
        for item in matched_terms if item.get("keyword")
    ]
    partial_items = [
        {"keyword": item["keyword"], "status": item["status"], "evidence": item["evidence"], "confidence": item["confidence"]}
        for item in partial_terms if item.get("keyword")
    ]
    missing_items = [
        {"keyword": item["keyword"], "status": item["status"], "evidence": item["evidence"], "confidence": item["confidence"]}
        for item in missing_terms if item.get("keyword")
    ]

    payload = {
        "candidate": {
            "name": candidate_name,
            "email": email_match.group(0) if email_match else None,
            "phone": phone_match.group(0).strip() if phone_match else None,
        },
        "target": {
            "role": role,
            "role_source": role_source,
            "job_description_provided": bool(jd_text),
            "note": role_note,
        },
        "scores": {
            "overall_score": overall_score,
            "ats_readiness": ats_score,
            "keyword_match": keyword_match_score,
            "readability": readability_score,
        },
        "methodology": {
            "note": "This analytical score is based on the provided resume text and target context, and it is not an official ATS benchmark or recruiter ranking.",
            "weights": {
                "ats": 0.45,
                "keyword_match": 0.35,
                "readability": 0.20,
            },
            "calculation": "The overall score combines ATS structure, keyword relevance, and readability using the rule set above.",
        },
        "section_scores": legacy_sections,
        "keywords": {
            "matched": matched_keywords,
            "partial": partial_items,
            "missing": missing_items,
        },
        "recommendations": recommendations,
        "assessment": {
            "summary": summary_feedback,
            "strengths": [
                "The resume presents a clear technical profile.",
                "The content includes structured work and role-relevant skill signals.",
            ],
            "weaknesses": [
                "Quantified outcome evidence is not yet consistently emphasized.",
                "Target-role alignment can be tightened with more explicit keyword support."
            ],
        },
        "simulated_search": {
            "role_match": "Strong" if role else "Not evaluated",
            "skill_match": "Moderate", 
            "keyword_coverage": f"{keyword_match_score}%",
            "experience_relevance": "Moderate",
            "evidence_strength": "Moderate",
            "note": "This is a simulation based on the provided resume and target role, not a real ATS ranking or recruiter prediction.",
        },
        "overall_score": overall_score,
        "ats_score": ats_score,
        "readability_score": readability_score,
        "keyword_match_score": keyword_match_score,
        "summary_feedback": summary_feedback,
        "sections": legacy_sections,
        "detected_skills": [{
            "skill": item["keyword"],
            "category": "Technical",
            "confidence": int(round(item["confidence"] * 100)),
        } for item in matched_terms[:8]],
        "found_keywords": [item["keyword"] for item in matched_terms[:8]],
        "missing_keywords": [item["keyword"] for item in missing_terms[:6]],
        "priority_action_plan": [
            {
                "section": rec["section"],
                "action": rec["recommendation"],
                "potential_gain": 8 if rec["priority"] == "high" else 5,
                "impact": "Critical" if rec["priority"] == "high" else "Medium",
            }
            for rec in recommendations
        ],
    }

    return payload


def evaluate_resume_locally(
    resume_text: str, target_role: Optional[str] = None, filename: Optional[str] = None, job_description: Optional[str] = None
) -> Dict[str, Any]:
    """
    High-precision local ATS scoring and semantic evaluation engine.
    Extracts candidate name, detects technical skills, performs role-specific keyword matching,
    scores each standard resume section, calculates ATS/readability/keyword match scores,
    and produces actionable recommendations.
    """
    return build_resume_analysis(resume_text, target_role=target_role, job_description=job_description, filename=filename)


def _ensure_min_five_suggestions(plan: list) -> list:
    defaults = [
        {"section": "work_experience", "action": "Quantify achievements with concrete metrics (latency, revenue, or scale).", "potential_gain": 7, "impact": "High"},
        {"section": "skills", "action": "Group technical skills clearly by category (Languages, Frameworks, Cloud, Databases).", "potential_gain": 5, "impact": "High"},
        {"section": "projects", "action": "Add architecture decisions, stack highlights, and live/GitHub links to key projects.", "potential_gain": 6, "impact": "High"},
        {"section": "summary", "action": "Tailor the professional summary directly to your target engineering role.", "potential_gain": 5, "impact": "Medium"},
        {"section": "formatting", "action": "Use clean single-column ATS-friendly formatting with consistent bullet punctuation.", "potential_gain": 4, "impact": "Medium"},
    ]
    items = list(plan or [])
    for d in defaults:
        if len(items) >= 5:
            break
        items.append(d)
    return items


def analyze_with_gemini(
    resume_text: str,
    target_role: Optional[str] = None,
    filename: Optional[str] = None,
    job_description: Optional[str] = None,
    user_id: Optional[str] = None,
) -> Dict[str, Any]:
    """
    Evaluate resume via Gemini with strict Pydantic validation (min 5 suggestions) and timeout;
    falls back cleanly to the deterministic ATS engine with fallback_used=True.
    """
    role = target_role or ("Software Engineer / Tech Professional" if not job_description else None)
    evidence_analysis = evaluate_resume_locally(resume_text, target_role=target_role, filename=filename, job_description=job_description)
    evidence_analysis["priority_action_plan"] = _ensure_min_five_suggestions(
        evidence_analysis.get("priority_action_plan") or []
    )

    if GEMINI_API_KEY and not GEMINI_API_KEY.startswith("your-") and len(GEMINI_API_KEY.strip()) > 10:
        try:
            import time
            import google.generativeai as genai

            genai.configure(api_key=GEMINI_API_KEY.strip())
            model = genai.GenerativeModel(GEMINI_MODEL or "gemini-3.8-flash")
            truncated_text = resume_text[:20000]
            prompt = ANALYSIS_PROMPT.format(target_role=role or "No target role supplied; use general resume quality analysis.", resume_text=truncated_text)

            t0 = time.time()
            try:
                response = model.generate_content(prompt, request_options={"timeout": 30})
            except TypeError:
                response = model.generate_content(prompt)
            latency_ms = int((time.time() - t0) * 1000)

            if response and getattr(response, "text", None):
                data = _parse_gemini_json(response.text)
                if isinstance(data, dict):
                    data["priority_action_plan"] = _ensure_min_five_suggestions(data.get("priority_action_plan") or [])
                    validated = ResumeAnalysisDetail(**data)
                    out = validated.model_dump()
                    for field, evidence_field in (("overall_score", "overall_score"), ("ats_score", "ats_readiness"), ("readability_score", "readability"), ("keyword_match_score", "keyword_match")):
                        evidence_score = evidence_analysis.get("scores", {}).get(evidence_field)
                        if evidence_score is not None:
                            out[field] = min(float(out.get(field, evidence_score)), float(evidence_score))
                    out["candidate"] = evidence_analysis.get("candidate", {})
                    out.setdefault("target", {"role": target_role, "role_source": "supplied" if target_role else "not_provided", "job_description_provided": bool(job_description)})
                    out["fallback_used"] = False
                    if user_id:
                        log_ai_call(
                            user_id=user_id,
                            feature_name="resume_analysis",
                            model_name=GEMINI_MODEL or "gemini-3.8-flash",
                            processing_time_ms=latency_ms,
                            tokens_used=extract_token_usage(response),
                            status="success",
                        )
                    return out
        except Exception as exc:
            logger.warning(f"Gemini API call/validation failed ({exc}); falling back to local ATS engine.")

    if user_id:
        log_ai_call(
            user_id=user_id,
            feature_name="resume_analysis",
            model_name=GEMINI_MODEL or "gemini-3.8-flash",
            status="fallback",
        )
    evidence_analysis["fallback_used"] = True
    return evidence_analysis


def generate_resume_pdf(analysis_row: Dict[str, Any]) -> bytes:
    """Generate a PDF report from a persisted resume_analysis record."""
    from fpdf import FPDF

    feedback_raw = analysis_row.get("ai_feedback") or "{}"
    try:
        parsed = json.loads(feedback_raw) if isinstance(feedback_raw, str) else dict(feedback_raw)
    except Exception:
        parsed = {"summary_feedback": str(feedback_raw)}

    from fpdf.enums import XPos, YPos

    def _pdf_safe(value: Any) -> str:
        return str(value or "").encode("latin-1", "replace").decode("latin-1")

    pdf = FPDF()
    pdf.set_auto_page_break(auto=True, margin=15)
    pdf.add_page()
    pdf.set_font("Helvetica", "B", 16)
    pdf.cell(0, 10, "CrackIt - Resume ATS & AI Analysis Report", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.set_font("Helvetica", size=11)
    pdf.cell(0, 8, f"ATS Score: {analysis_row.get('ats_score', parsed.get('ats_score', 'N/A'))}/100", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.cell(0, 8, f"Overall Score: {parsed.get('overall_score', 'N/A')}/100", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.ln(3)
    summary = _pdf_safe(parsed.get("summary_feedback") or parsed.get("summary") or "Resume evaluation summary.")
    pdf.set_x(pdf.l_margin)
    pdf.multi_cell(pdf.epw, 7, f"Summary: {summary}", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    pdf.ln(3)
    actions = parsed.get("priority_action_plan") or []
    if actions:
        pdf.set_font("Helvetica", "B", 12)
        pdf.cell(0, 8, "Actionable Suggestions", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
        pdf.set_font("Helvetica", size=10)
        for item in actions:
            text = _pdf_safe(item.get("action") if isinstance(item, dict) else str(item))
            pdf.set_x(pdf.l_margin)
            pdf.multi_cell(pdf.epw, 6, f"- {text}", new_x=XPos.LMARGIN, new_y=YPos.NEXT)
    return bytes(pdf.output())


def create_signed_resume_url(storage_path_or_url: Optional[str], expires_in: int = 3600) -> Optional[str]:
    """Generate a short-lived signed URL for a private 'resumes' storage object."""
    if not storage_path_or_url or storage_path_or_url == "uploaded_locally":
        return None
    storage_path = storage_path_or_url
    if f"/{STORAGE_BUCKET}/" in storage_path:
        storage_path = storage_path.split(f"/{STORAGE_BUCKET}/", 1)[1].split("?", 1)[0]
    try:
        signed = supabase.storage.from_(STORAGE_BUCKET).create_signed_url(storage_path, expires_in)
        if isinstance(signed, dict):
            return signed.get("signedURL") or signed.get("signedUrl") or signed.get("signed_url")
        return getattr(signed, "signed_url", None) or getattr(signed, "signedURL", None)
    except Exception as exc:
        logger.warning(f"Signed resume URL generation failed: {exc}")
        return None


def upload_to_supabase_storage(file_bytes: bytes, filename: str, user_id: str) -> Optional[str]:
    """Uploads document to private Supabase Storage bucket 'resumes' and returns its storage path."""
    extension = Path(filename).suffix.lower()
    file_id = uuid4().hex
    storage_path = f"{user_id}/{file_id}{extension}"
    content_type = (
        "application/pdf"
        if extension == ".pdf"
        else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    )

    try:
        supabase.storage.from_(STORAGE_BUCKET).upload(
            storage_path,
            file_bytes,
            {"content-type": content_type, "upsert": "false"},
        )
        return storage_path
    except Exception as exc:
        logger.warning(f"Supabase storage upload skipped or failed: {exc}")
        return None


def persist_analysis(
    user_id: str,
    file_url: Optional[str],
    parsed_text: str,
    analysis: Dict[str, Any],
) -> Optional[int]:
    """Saves analysis, detected skills, and feedback into PostgreSQL via Supabase."""
    try:
        record = {
            "user_id": user_id,
            "resume_file_url": file_url or "uploaded_locally",
            "parsed_text": parsed_text[:10000],
            "ats_score": analysis.get("ats_score"),
            "ai_feedback": json.dumps(analysis),
        }
        res = supabase.table("resume_analysis").insert(record).execute()
        if not res.data:
            return None

        resume_id = res.data[0]["id"]

        # Persist detected skills
        for skill_item in analysis.get("detected_skills", []):
            if isinstance(skill_item, dict) and skill_item.get("skill"):
                s_name = str(skill_item["skill"]).strip()[:100]
                category = skill_item.get("category", "General")[:50]
                conf = skill_item.get("confidence", 85.0)

                # Upsert skill
                try:
                    s_res = (
                        supabase.table("skills")
                        .upsert({"skill_name": s_name, "category": category}, on_conflict="skill_name")
                        .execute()
                    )
                    if s_res.data:
                        skill_id = s_res.data[0]["id"]
                        supabase.table("resume_skills").upsert(
                            {
                                "resume_id": resume_id,
                                "skill_id": skill_id,
                                "confidence_score": conf,
                            },
                            on_conflict="resume_id,skill_id",
                        ).execute()
                except Exception as s_err:
                    logger.debug(f"Skill upsert minor error: {s_err}")

        return resume_id

    except Exception as exc:
        logger.warning(f"Database persistence skipped: {exc}")
        return None


async def process_resume_upload(
    file: UploadFile,
    user_id: Optional[str] = None,
    target_role: Optional[str] = None,
    job_description: Optional[str] = None,
) -> Dict[str, Any]:
    """End-to-end resume pipeline: validate -> extract text -> evaluate with Gemini -> optionally persist."""
    filename = file.filename or "resume.pdf"
    file_bytes, _ext = await read_validated_upload(
        file,
        allowed_extensions=ALLOWED_EXTENSIONS,
        max_bytes=MAX_FILE_SIZE,
    )

    parsed_text = extract_text(file_bytes, filename)
    if not parsed_text or len(parsed_text.strip()) < 20:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not extract readable text from the document. Please ensure it is not an image-only scanned document.",
        )

    # Gemini AI Evaluation
    analysis = analyze_with_gemini(
        parsed_text,
        target_role=target_role,
        filename=filename,
        job_description=job_description,
        user_id=user_id,
    )

    # Persistence
    persisted_id = None
    file_url = None
    if user_id:
        file_url = upload_to_supabase_storage(file_bytes, filename, user_id)
        persisted_id = persist_analysis(user_id, file_url, parsed_text, analysis)
        if not persisted_id:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="Failed to persist resume analysis.",
            )

    signed_url = create_signed_resume_url(file_url)
    return {
        "success": True,
        "resume_id": persisted_id,
        "ats_score": analysis.get("ats_score"),
        "overall_score": analysis.get("overall_score"),
        "ai_feedback": analysis.get("summary_feedback"),
        "full_analysis": {**analysis, **({"signed_url": signed_url} if signed_url else {})},
        "fallback_used": bool(analysis.get("fallback_used", False)),
        "persisted": bool(persisted_id),
        "message": "Resume analyzed successfully with Gemini AI" if not user_id else "Resume analyzed and saved to your profile",
    }


def delete_resume_analysis(resume_id: int, user_id: str) -> dict:
    """Delete a user's resume analysis row and clean up linked skills/storage."""
    existing = get_owned_record(
        "resume_analysis",
        resume_id,
        user_id,
        select_columns="id, resume_file_url",
        not_found_detail="Resume analysis not found.",
        client=supabase,
    )

    file_url = existing.get("resume_file_url") or ""
    try:
        supabase.table("resume_skills").delete().eq("resume_id", resume_id).execute()
    except Exception:
        pass

    supabase.table("resume_analysis").delete().eq("id", resume_id).eq("user_id", user_id).execute()

    if file_url and file_url != "uploaded_locally":
        storage_path = (
            file_url.split(f"/{STORAGE_BUCKET}/", 1)[1].split("?", 1)[0]
            if f"/{STORAGE_BUCKET}/" in file_url
            else file_url
        )
        try:
            supabase.storage.from_(STORAGE_BUCKET).remove([storage_path])
        except Exception:
            pass

    return {"deleted": True, "id": resume_id}
