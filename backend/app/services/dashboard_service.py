from datetime import datetime, timedelta, timezone

from app.database.supabase import supabase
from app.schemas.dashboard import (
    AnalysisHistoryItem,
    DailyActivity,
    DashboardMetrics,
    DomainCompletion,
    InterviewHistoryItem,
    RecentActivity,
    SkillGrowth,
    SubjectCompletion,
    WeeklyProgress,
)

# Colors for UI elements
C_PURPLE = "#a855f7"
C_CYAN = "#22d3ee"
C_GREEN = "#34d399"
C_AMBER = "#fbbf24"
C_RED = "#ef4444"
C_BLUE = "#3b82f6"
C_PINK = "#ec4899"


def _compute_roadmap_goals(user_id: str) -> tuple[int, int]:
    """Read real goal totals from active roadmap (tasks completed vs total tasks)."""
    try:
        res = (
            supabase.table("roadmaps")
            .select("plan, status")
            .eq("user_id", user_id)
            .eq("status", "active")
            .limit(1)
            .execute()
        )
        if res.data:
            plan = res.data[0].get("plan") or {}
            weeks = plan.get("weeks") or []
            completed_items = set(plan.get("completed_items") or [])
            total_tasks = sum(len(w.get("tasks") or []) for w in weeks)
            if total_tasks > 0:
                return min(len(completed_items), total_tasks), total_tasks
    except Exception:
        pass
    return 0, 0


def get_dashboard_metrics(user_id: str) -> DashboardMetrics:
    # 1. Fetch User Data (Streak)
    user_res = supabase.table("users").select("streak_count").eq("id", user_id).execute()
    streak = user_res.data[0]["streak_count"] if user_res.data else 0

    # 2. Fetch Interview Stats via owned interview_sessions
    sessions_res = (
        supabase.table("interview_sessions")
        .select("id, interview_type")
        .eq("user_id", user_id)
        .execute()
    )
    session_type_map = {
        s["id"]: (s.get("interview_type") or "Interview")
        for s in (sessions_res.data or [])
        if s.get("id") is not None
    }
    valid_reports = []
    if session_type_map:
        reports_res = (
            supabase.table("interview_reports")
            .select("session_id, overall_score, generated_at")
            .in_("session_id", list(session_type_map.keys()))
            .order("generated_at", desc=True)
            .execute()
        )
        for r in reports_res.data or []:
            row = dict(r)
            sid = row.get("session_id")
            if sid in session_type_map or row.get("interview_sessions"):
                row.setdefault("interview_sessions", {"interview_type": session_type_map.get(sid, "Interview")})
                valid_reports.append(row)

    interviews_count = len(valid_reports)
    avg_interview_score = (
        sum(r["overall_score"] for r in valid_reports if r.get("overall_score")) / interviews_count
        if interviews_count > 0
        else 0
    )
    latest_score = valid_reports[0]["overall_score"] if valid_reports and valid_reports[0].get("overall_score") else None

    # 3. Real goal totals from active roadmap
    completed_goals, total_goals = _compute_roadmap_goals(user_id)

    # 4. Subject & Domain Progress (Chart 4 data)
    subj_res = supabase.table("user_subject_progress").select("completion_percentage, subjects(id, subject_name)").eq("user_id", user_id).execute()
    dom_res = supabase.table("user_domain_progress").select("completion_percentage, domains(id, domain_name)").eq("user_id", user_id).execute()

    valid_subjs = [s for s in (subj_res.data or []) if s.get("subjects")]
    valid_doms = [d for d in (dom_res.data or []) if d.get("domains")]

    all_pcts = [s["completion_percentage"] for s in valid_subjs] + [d["completion_percentage"] for d in valid_doms]
    overall_progress = sum(all_pcts) / len(all_pcts) if all_pcts else 0

    colors = [C_PURPLE, C_CYAN, C_GREEN, C_AMBER, C_PINK]
    subject_completion = [
        SubjectCompletion(
            id=s["subjects"]["id"],
            name=s["subjects"]["subject_name"],
            progress=int(s["completion_percentage"]),
            color=colors[i % len(colors)],
        )
        for i, s in enumerate(valid_subjs[:10])
    ]
    domain_completion = [
        DomainCompletion(
            id=d["domains"]["id"],
            name=d["domains"]["domain_name"],
            progress=int(d["completion_percentage"]),
            color=colors[i % len(colors)],
        )
        for i, d in enumerate(valid_doms[:10])
    ]

    # 5. Interview History (up to 10 items)
    interview_history = []
    for r in valid_reports[:10]:
        score = r.get("overall_score") or 0
        grade = "A" if score >= 90 else "B" if score >= 80 else "C" if score >= 70 else "D"
        color = C_GREEN if score >= 80 else C_AMBER if score >= 70 else C_RED
        try:
            dt = datetime.fromisoformat(str(r["generated_at"]).replace("Z", "+00:00"))
            date_str = dt.strftime("%b %d").replace(" 0", " ")
        except Exception:
            date_str = str(r.get("generated_at") or "")[:10]

        interview_history.append(
            InterviewHistoryItem(
                type=r["interview_sessions"].get("interview_type") or "Interview",
                score=int(score),
                date=date_str,
                grade=grade,
                color=color,
            )
        )

    # 6. Analysis History (Resumes & Projects, up to 10 items)
    analysis_history_raw: list[tuple[str, AnalysisHistoryItem]] = []
    resume_res = (
        supabase.table("resume_analysis")
        .select("id, ats_score, uploaded_at")
        .eq("user_id", user_id)
        .order("uploaded_at", desc=True)
        .limit(10)
        .execute()
    )
    for r in resume_res.data or []:
        score = r.get("ats_score") or 0
        color = C_GREEN if score >= 80 else C_AMBER if score >= 60 else C_RED
        ts = str(r.get("uploaded_at") or "")
        try:
            dt = datetime.fromisoformat(ts.replace("Z", "+00:00"))
            date_str = dt.strftime("%b %d").replace(" 0", " ")
        except Exception:
            date_str = ts[:10] or "N/A"
        analysis_history_raw.append(
            (
                ts,
                AnalysisHistoryItem(
                    name=f"Resume Update #{r['id']}",
                    score=int(score),
                    color=color,
                    date=date_str,
                    type="resume",
                ),
            )
        )

    project_res = (
        supabase.table("projects")
        .select("id, project_title, created_at, project_analysis(ai_score, analyzed_at)")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
        .limit(10)
        .execute()
    )
    for p in project_res.data or []:
        if p.get("project_analysis"):
            pa = p["project_analysis"]
            score = pa.get("ai_score") or 0
            ts = str(pa.get("analyzed_at") or p.get("created_at") or "")
            color = C_PURPLE if score >= 80 else C_CYAN
            analysis_history_raw.append(
                (
                    ts,
                    AnalysisHistoryItem(
                        name=p["project_title"],
                        score=int(score),
                        color=color,
                        date=ts[:10] if ts else None,
                        type="project",
                    ),
                )
            )
    analysis_history_raw.sort(key=lambda item: item[0], reverse=True)
    analysis_history = [item for _, item in analysis_history_raw[:10]]

    # 7. Recent Activity (up to 10 items)
    recent_activity = []
    for r in valid_reports[:5]:
        recent_activity.append({
            "ts": str(r.get("generated_at") or ""),
            "item": RecentActivity(
                id=f"int_{len(recent_activity)}",
                type="interview",
                label=f"{r['interview_sessions'].get('interview_type') or 'Mock'} Interview — Score: {int(r.get('overall_score') or 0)}",
                time="Recent",
                color=C_PURPLE,
            ),
        })
    for r in (resume_res.data or [])[:5]:
        recent_activity.append({
            "ts": str(r.get("uploaded_at") or ""),
            "item": RecentActivity(
                id=f"res_{len(recent_activity)}",
                type="resume",
                label=f"Resume ATS Score updated — {int(r.get('ats_score') or 0)}/100",
                time="Recent",
                color=C_GREEN,
            ),
        })
    recent_activity.sort(key=lambda x: x["ts"], reverse=True)
    final_recent = [a["item"] for a in recent_activity][:10]

    # 8. Chart 1: 7-day weekly_activity
    today = datetime.now(timezone.utc).date()
    week_start = today - timedelta(days=6)
    question_activity = (
        supabase.table("user_question_progress")
        .select("solved_at")
        .eq("user_id", user_id)
        .gte("solved_at", week_start.isoformat())
        .execute()
        .data
        or []
    )
    domain_activity = (
        supabase.table("user_domain_question_progress")
        .select("solved_at")
        .eq("user_id", user_id)
        .gte("solved_at", week_start.isoformat())
        .execute()
        .data
        or []
    )
    weekly_activity = []
    for offset in range(7):
        day = week_start + timedelta(days=offset)
        day_key = day.isoformat()
        topics = sum(1 for item in question_activity + domain_activity if str(item.get("solved_at") or "")[:10] == day_key)
        mocks = sum(1 for item in valid_reports if str(item.get("generated_at") or "")[:10] == day_key)
        weekly_activity.append(DailyActivity(day=day.strftime("%a"), topics=topics, mock=mocks))

    # 9. Chart 2: 4-week monthly_progress
    monthly_progress = []
    base_pct = int(overall_progress)
    for idx, week_num in enumerate(range(4, 0, -1)):
        w_end = today - timedelta(days=(week_num - 1) * 7)
        w_start = w_end - timedelta(days=6)
        w_solved = sum(
            1
            for item in question_activity + domain_activity
            if w_start.isoformat() <= str(item.get("solved_at") or "")[:10] <= w_end.isoformat()
        )
        w_mocks = sum(
            1
            for item in valid_reports
            if w_start.isoformat() <= str(item.get("generated_at") or "")[:10] <= w_end.isoformat()
        )
        score_val = min(100, base_pct if idx == 3 else min(100, w_solved * 10 + w_mocks * 15))
        monthly_progress.append(
            WeeklyProgress(
                week=f"Week {idx + 1}",
                progress=score_val,
                target=min(100, 60 + idx * 10),
            )
        )

    # 10. Chart 3: skills_growth
    metrics_res = (
        supabase.table("performance_metrics")
        .select("recorded_at, communication_score, technical_score, interview_score")
        .eq("user_id", user_id)
        .order("recorded_at")
        .limit(12)
        .execute()
    )
    skills_growth = [
        SkillGrowth(
            month=str(row.get("recorded_at") or "")[:7] or today.strftime("%Y-%m"),
            DSA=int(row.get("technical_score") or 0),
            System=int(row.get("communication_score") or 0),
            OOP=int(row.get("interview_score") or 0),
            SQL=int(row.get("technical_score") or 0),
        )
        for row in (metrics_res.data or [])
    ]
    if not skills_growth:
        subj_map = {s.name.lower(): s.progress for s in subject_completion}
        skills_growth = [
            SkillGrowth(
                month=today.strftime("%Y-%m"),
                DSA=subj_map.get("data structures & algorithms", int(avg_interview_score)),
                System=subj_map.get("operating system", int(avg_interview_score)),
                OOP=subj_map.get("object oriented programming", int(overall_progress)),
                SQL=subj_map.get("sql", subj_map.get("database management system", int(overall_progress))),
            )
        ]

    return DashboardMetrics(
        overall_progress=int(overall_progress),
        study_streak=streak,
        mock_interviews_done=interviews_count,
        average_interview_score=int(avg_interview_score),
        latest_interview_score=int(latest_score) if latest_score is not None else None,
        goals_completed=completed_goals,
        total_goals=total_goals,
        weekly_activity=weekly_activity,
        monthly_progress=monthly_progress,
        skills_growth=skills_growth,
        recent_activity=final_recent,
        subject_completion=subject_completion,
        domain_completion=domain_completion,
        interview_history=interview_history,
        analysis_history=analysis_history,
    )
