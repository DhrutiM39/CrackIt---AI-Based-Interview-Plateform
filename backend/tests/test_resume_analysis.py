from app.services.resume_service import build_resume_analysis


def test_resume_analysis_keeps_target_role_explicit_and_exports_methodology():
    resume_text = """
    Alex Lee
    alex.lee@example.com | LinkedIn: linkedin.com/in/alexlee | GitHub: github.com/alexlee
    Summary: Senior Data Analyst specializing in analytics, SQL reporting, and BI automation.
    Experience:
    Built executive dashboards in Tableau and Power BI, analyzed customer retention trends,
    automated weekly ETL validation pipelines, and improved conversion rate by 12% across
    three product funnels over two years of production work.
    Skills: Python, SQL, Tableau, Power BI, Statistics, ETL, Data Modeling.
    Education: B.S. in Computer Science, State University.
    """

    analysis = build_resume_analysis(resume_text, target_role="Data Analyst")

    assert analysis["target"]["role"] == "Data Analyst"
    assert analysis["target"]["role_source"] == "supplied"
    assert analysis["scores"]["overall_score"] >= 0
    assert analysis["scores"]["overall_score"] <= 100
    assert analysis["methodology"]["note"]


def test_resume_analysis_classifies_keywords_without_hardcoded_defaults():
    resume_text = """
    Priya Sharma | priya@example.com | github.com/priya
    Experience: Designed and maintained SQL analytics marts, built Python data cleaning jobs,
    partnered with product managers on funnel cohort analysis, and mentored two junior analysts
    across billing and customer onboarding workflows during multiple release cycles.
    Technical Skills: Python, SQL, React, Excel, Communication, Team Leadership.
    Education: B.Tech in Information Technology, National Institute.
    """

    analysis = build_resume_analysis(resume_text, target_role="Data Analyst")

    matched = {item["keyword"] for item in analysis["keywords"]["matched"]}
    missing = {item["keyword"] for item in analysis["keywords"]["missing"]}

    assert "Python" in matched or "SQL" in matched
    assert all(not item.startswith("Snowflake") for item in missing)
    assert isinstance(analysis["keywords"]["matched"], list)
    assert isinstance(analysis["keywords"]["missing"], list)
    assert isinstance(analysis["keywords"]["partial"], list)


def test_recommendations_include_evidence_and_are_not_generic():
    resume_text = """
    Jordan Patel | jordan.patel@example.com | linkedin.com/in/jordanpatel
    Professional Experience:
    Built REST APIs with FastAPI and React interfaces for internal operational tools,
    improved form submission reliability, collaborated with backend engineers during sprint
    reviews, and maintained deployment documentation for internal web portals across teams.
    Skills: React, TypeScript, Python, REST APIs, Git.
    Education: Bachelor of Engineering in Software Systems.
    """

    analysis = build_resume_analysis(resume_text, target_role="Full Stack Developer")

    assert len(analysis["recommendations"]) >= 1
    first = analysis["recommendations"][0]
    assert "issue" in first
    assert "evidence" in first
    assert "why" in first
    assert "recommendation" in first
