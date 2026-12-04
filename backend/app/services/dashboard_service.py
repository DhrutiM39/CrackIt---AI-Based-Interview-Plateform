from collections import defaultdict
from datetime import date, datetime, timedelta, timezone
from typing import Any, Literal

from app.database.supabase import supabase
from app.schemas.dashboard import (
    ActivityPoint,
    AnalysisHistoryItem,
    CompletionSlice,
    DailyGoal,
    DashboardMetrics,
    DomainCompletion,
    InterviewHistoryItem,
    ProgressBreakdown,
    RecentActivity,
    SkillScore,
    SubjectCompletion,
)

C_PURPLE = "#a855f7"
C_CYAN = "#22d3ee"
C_GREEN = "#34d399"
C_AMBER = "#fbbf24"
C_RED = "#ef4444"
C_PINK = "#ec4899"

DashboardRange = Literal["week", "month", "all"]


def _range_start(range_name: DashboardRange, today: date) -> date | None:
    if range_name == "week":
        return today - timedelta(days=6)
    if range_name == "month":
        return today.replace(day=1)
    return None


def _apply_range(query: Any, field: str, start_date: date | None) -> Any:
    if start_date is not None:
        return query.gte(field, start_date.isoformat())
    return query


def _utc_date(value: Any) -> date | None:
    if not value:
        return None
    try:
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            parsed = parsed.replace(tzinfo=timezone.utc)
        return parsed.astimezone(timezone.utc).date()
    except ValueError:
        return None


def _build_activity_chart(
    question_activity: list[dict],
    domain_activity: list[dict],
    reports: list[dict],
    range_name: DashboardRange,
    today: date,
) -> list[ActivityPoint]:
    if range_name == "week":
        periods = [today - timedelta(days=offset) for offset in range(6, -1, -1)]
        key_for = lambda item: item.isoformat()
        label_for = lambda item: item.strftime("%a")
    elif range_name == "month":
        periods = [
            date(today.year, today.month, day)
            for day in range(1, today.day + 1)
        ]
        key_for = lambda item: item.isoformat()
        label_for = lambda item: item.strftime("%b %d")
    else:
        event_dates = [
            parsed
            for item in question_activity + domain_activity
            if (parsed := _utc_date(item.get("solved_at"))) is not None
        ]
        event_dates.extend(
            parsed
            for item in reports
            if (parsed := _utc_date(item.get("generated_at"))) is not None
        )
        if not event_dates:
            return []
        first_event = min(event_dates)
        first_month = date(first_event.year, first_event.month, 1)
        current_month = date(today.year, today.month, 1)
        periods = []
        cursor = first_month
        while cursor <= current_month:
            periods.append(cursor)
            cursor = date(
                cursor.year + (cursor.month == 12),
                1 if cursor.month == 12 else cursor.month + 1,
                1,
            )
        key_for = lambda item: item.strftime("%Y-%m")
        label_for = lambda item: item.strftime("%b %Y")

    question_counts: dict[str, int] = defaultdict(int)
    interview_counts: dict[str, int] = defaultdict(int)
    for item in question_activity + domain_activity:
        solved_date = _utc_date(item.get("solved_at"))
        if solved_date is not None:
            question_counts[key_for(solved_date)] += 1
    for item in reports:
        report_date = _utc_date(item.get("generated_at"))
        if report_date is not None:
            interview_counts[key_for(report_date)] += 1

    return [
        ActivityPoint(
            period=label_for(period),
            questions=question_counts[key_for(period)],
            interviews=interview_counts[key_for(period)],
        )
        for period in periods
    ]


def get_dashboard_metrics(
    user_id: str,
    range_name: DashboardRange = "week",
) -> DashboardMetrics:
    today = datetime.now(timezone.utc).date()
    start_date = _range_start(range_name, today)

    user_res = supabase.table("users").select("streak_count").eq("id", user_id).execute()
    streak = user_res.data[0].get("streak_count", 0) if user_res.data else 0

    sessions_res = (
        supabase.table("interview_sessions")
        .select("id, interview_type")
        .eq("user_id", user_id)
        .execute()
    )
    session_type_map = {
        session["id"]: session.get("interview_type") or "Interview"
        for session in (sessions_res.data or [])
        if session.get("id") is not None
    }

    valid_reports = []
    if session_type_map:
        reports_query = (
            supabase.table("interview_reports")
            .select("session_id, overall_score, generated_at")
            .in_("session_id", list(session_type_map))
            .order("generated_at", desc=True)
        )
        reports_res = _apply_range(reports_query, "generated_at", start_date).execute()
        for report in reports_res.data or []:
            session_id = report.get("session_id")
            if session_id in session_type_map or report.get("interview_sessions"):
                row = dict(report)
                row.setdefault(
                    "interview_sessions",
                    {"interview_type": session_type_map.get(session_id, "Interview")},
                )
                valid_reports.append(row)

    interviews_count = len(valid_reports)
    scored_reports = [
        float(report["overall_score"])
        for report in valid_reports
        if report.get("overall_score") is not None
    ]
    avg_interview_score = (
        sum(scored_reports) / len(scored_reports) if scored_reports else 0
    )
    latest_score = (
        valid_reports[0].get("overall_score") if valid_reports else None
    )

    subject_res = (
        supabase.table("user_subject_progress")
        .select(
            "completed_questions, total_questions, completion_percentage, "
            "subjects(id, subject_name)"
        )
        .eq("user_id", user_id)
        .execute()
    )
    domain_res = (
        supabase.table("user_domain_progress")
        .select(
            "completed_questions, total_questions, completion_percentage, "
            "domains(id, domain_name)"
        )
        .eq("user_id", user_id)
        .execute()
    )
    valid_subjects = [
        row for row in (subject_res.data or []) if row.get("subjects")
    ]
    valid_domains = [
        row for row in (domain_res.data or []) if row.get("domains")
    ]

    percentages = [
        float(row.get("completion_percentage") or 0)
        for row in valid_subjects + valid_domains
    ]
    overall_progress = sum(percentages) / len(percentages) if percentages else 0

    colors = [C_PURPLE, C_CYAN, C_GREEN, C_AMBER, C_PINK]
    subject_completion = [
        SubjectCompletion(
            id=row["subjects"]["id"],
            name=row["subjects"]["subject_name"],
            progress=int(float(row.get("completion_percentage") or 0)),
            color=colors[index % len(colors)],
        )
        for index, row in enumerate(valid_subjects[:10])
    ]
    domain_completion = [
        DomainCompletion(
            id=row["domains"]["id"],
            name=row["domains"]["domain_name"],
            progress=int(float(row.get("completion_percentage") or 0)),
            color=colors[index % len(colors)],
        )
        for index, row in enumerate(valid_domains[:10])
    ]
    bar_chart = [
        ProgressBreakdown(
            name=item.name,
            progress=item.progress,
            color=item.color,
            kind="subject",
        )
        for item in subject_completion
    ] + [
        ProgressBreakdown(
            name=item.name,
            progress=item.progress,
            color=item.color,
            kind="domain",
        )
        for item in domain_completion
    ]

    completed_questions = sum(
        max(0, int(row.get("completed_questions") or 0))
        for row in valid_subjects + valid_domains
    )
    total_questions = sum(
        max(0, int(row.get("total_questions") or 0))
        for row in valid_subjects + valid_domains
    )
    pie_chart = (
        [
            CompletionSlice(name="Completed", value=completed_questions, color=C_GREEN),
            CompletionSlice(
                name="Remaining",
                value=max(0, total_questions - completed_questions),
                color=C_CYAN,
            ),
        ]
        if total_questions > 0
        else []
    )

    interview_history = []
    for report in valid_reports[:10]:
        score = float(report.get("overall_score") or 0)
        grade = "A" if score >= 90 else "B" if score >= 80 else "C" if score >= 70 else "D"
        color = C_GREEN if score >= 80 else C_AMBER if score >= 70 else C_RED
        report_date = _utc_date(report.get("generated_at"))
        date_label = (
            report_date.strftime("%b %d").replace(" 0", " ")
            if report_date
            else str(report.get("generated_at") or "")[:10]
        )
        interview_history.append(
            InterviewHistoryItem(
                type=report["interview_sessions"].get("interview_type") or "Interview",
                score=int(score),
                date=date_label,
                grade=grade,
                color=color,
            )
        )

    resume_query = (
        supabase.table("resume_analysis")
        .select("id, ats_score, uploaded_at")
        .eq("user_id", user_id)
        .order("uploaded_at", desc=True)
    )
    resume_res = _apply_range(resume_query, "uploaded_at", start_date).limit(10).execute()
    analysis_history_raw: list[tuple[str, AnalysisHistoryItem]] = []
    for resume in resume_res.data or []:
        score = float(resume.get("ats_score") or 0)
        color = C_GREEN if score >= 80 else C_AMBER if score >= 60 else C_RED
        timestamp = str(resume.get("uploaded_at") or "")
        parsed_date = _utc_date(timestamp)
        date_label = parsed_date.strftime("%b %d").replace(" 0", " ") if parsed_date else timestamp[:10] or "N/A"
        analysis_history_raw.append(
            (
                timestamp,
                AnalysisHistoryItem(
                    name=f"Resume Update #{resume['id']}",
                    score=int(score),
                    color=color,
                    date=date_label,
                    type="resume",
                ),
            )
        )

    project_query = (
        supabase.table("projects")
        .select("id, project_title, created_at, project_analysis(ai_score, analyzed_at)")
        .eq("user_id", user_id)
        .order("created_at", desc=True)
    )
    project_res = _apply_range(project_query, "created_at", start_date).limit(10).execute()
    for project in project_res.data or []:
        analysis = project.get("project_analysis")
        if analysis:
            score = float(analysis.get("ai_score") or 0)
            timestamp = str(analysis.get("analyzed_at") or project.get("created_at") or "")
            color = C_PURPLE if score >= 80 else C_CYAN
            analysis_history_raw.append(
                (
                    timestamp,
                    AnalysisHistoryItem(
                        name=project["project_title"],
                        score=int(score),
                        color=color,
                        date=timestamp[:10] if timestamp else None,
                        type="project",
                    ),
                )
            )
    analysis_history_raw.sort(key=lambda item: item[0], reverse=True)
    analysis_history = [item for _, item in analysis_history_raw[:10]]

    recent_activity = []
    for report in valid_reports[:5]:
        recent_activity.append(
            {
                "ts": str(report.get("generated_at") or ""),
                "item": RecentActivity(
                    id=f"int_{len(recent_activity)}",
                    type="interview",
                    label=(
                        f"{report['interview_sessions'].get('interview_type') or 'Mock'} "
                        f"Interview — Score: {int(report.get('overall_score') or 0)}"
                    ),
                    time="Recent",
                    color=C_PURPLE,
                ),
            }
        )
    for resume in (resume_res.data or [])[:5]:
        recent_activity.append(
            {
                "ts": str(resume.get("uploaded_at") or ""),
                "item": RecentActivity(
                    id=f"res_{len(recent_activity)}",
                    type="resume",
                    label=f"Resume ATS Score updated — {int(resume.get('ats_score') or 0)}/100",
                    time="Recent",
                    color=C_GREEN,
                ),
            }
        )
    recent_activity.sort(key=lambda item: item["ts"], reverse=True)
    final_recent = [activity["item"] for activity in recent_activity[:10]]

    question_query = (
        supabase.table("user_question_progress")
        .select("solved_at")
        .eq("user_id", user_id)
        .eq("completed", True)
    )
    question_activity = _apply_range(question_query, "solved_at", start_date).execute().data or []
    domain_question_query = (
        supabase.table("user_domain_question_progress")
        .select("solved_at")
        .eq("user_id", user_id)
        .eq("completed", True)
    )
    domain_activity = _apply_range(domain_question_query, "solved_at", start_date).execute().data or []

    line_chart = _build_activity_chart(
        question_activity,
        domain_activity,
        valid_reports,
        range_name,
        today,
    )
    today_questions = sum(
        1
        for row in question_activity + domain_activity
        if _utc_date(row.get("solved_at")) == today
    )
    today_interviews = sum(
        1
        for row in valid_reports
        if _utc_date(row.get("generated_at")) == today
    )
    daily_goals = [
        DailyGoal(
            id="practice_questions",
            label="Solve 5 practice questions",
            completed=today_questions,
            target=5,
        ),
        DailyGoal(
            id="mock_interview",
            label="Complete 1 mock interview",
            completed=today_interviews,
            target=1,
        ),
    ]
    completed_goals = sum(min(goal.completed, goal.target) for goal in daily_goals)
    total_goals = sum(goal.target for goal in daily_goals)

    metrics_query = (
        supabase.table("performance_metrics")
        .select(
            "recorded_at, communication_score, technical_score, confidence_score, "
            "problem_solving_score, aptitude_score"
        )
        .eq("user_id", user_id)
        .order("recorded_at")
    )
    metrics_res = _apply_range(metrics_query, "recorded_at", start_date).execute()
    metric_fields = (
        ("Technical", "technical_score"),
        ("Communication", "communication_score"),
        ("Confidence", "confidence_score"),
        ("Problem Solving", "problem_solving_score"),
        ("Aptitude", "aptitude_score"),
    )
    radar_chart = []
    for label, field in metric_fields:
        values = [
            float(row[field])
            for row in (metrics_res.data or [])
            if row.get(field) is not None
        ]
        if values:
            radar_chart.append(
                SkillScore(metric=label, score=round(sum(values) / len(values)))
            )

    return DashboardMetrics(
        overall_progress=int(overall_progress),
        study_streak=streak,
        mock_interviews_done=interviews_count,
        average_interview_score=round(avg_interview_score),
        latest_interview_score=int(latest_score) if latest_score is not None else None,
        goals_completed=completed_goals,
        total_goals=total_goals,
        daily_goals=daily_goals,
        line_chart=line_chart,
        bar_chart=bar_chart,
        pie_chart=pie_chart,
        radar_chart=radar_chart,
        recent_activity=final_recent,
        subject_completion=subject_completion,
        domain_completion=domain_completion,
        interview_history=interview_history,
        analysis_history=analysis_history,
    )
