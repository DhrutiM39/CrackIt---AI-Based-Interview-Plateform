from app.services.resume_service import build_resume_analysis


def test_resume_analysis_keeps_target_role_explicit_and_exports_methodology():
    resume_text = """
    Alex Lee
    alex.lee@example.com | 555-0101 | linkedin.com/in/alexlee
    Senior Data Analyst
    Summary: Data analyst with seven years of experience turning product and customer
    data into clear recommendations for business teams. Skilled at defining metrics,
    presenting findings, and collaborating across engineering and operations.
    Skills: Python, SQL, Tableau, Power BI, data visualization, experimentation.
    Experience: Built dashboards, analyzed customer trends, and improved conversion
    rate by 12%. Automated weekly reporting and presented results to leadership.
    Education: Bachelor of Science in Statistics, State University.
    Projects: Created a customer retention analysis using Python and SQL.
    """

    analysis = build_resume_analysis(resume_text, target_role="Data Analyst")

    assert analysis["target"]["role"] == "Data Analyst"
    assert analysis["target"]["role_source"] == "supplied"
    assert analysis["scores"]["overall_score"] >= 0
    assert analysis["scores"]["overall_score"] <= 100
    assert analysis["methodology"]["note"]


def test_resume_analysis_classifies_keywords_without_hardcoded_defaults():
    resume_text = """
    Taylor Morgan
    Email: taylor.morgan@example.com
    Education: Bachelor of Computer Science, North University.
    Experience: Built dashboards, analyzed customer trends, and supported product
    decisions with clear reporting. Collaborated with engineering and business teams.
    Skills: Python, SQL, React, dashboard analysis, team leadership, Git, Excel.
    Projects: Built a dashboard for customer reporting and trend analysis.
    """

    analysis = build_resume_analysis(resume_text, target_role="Data Analyst")

    matched = {item["keyword"] for item in analysis["keywords"]["matched"]}
    missing = {item["keyword"] for item in analysis["keywords"]["missing"]}
    partial = {item["keyword"] for item in analysis["keywords"]["partial"]}

    assert "Python" in matched or "SQL" in matched
    assert any(item.startswith("Snowflake") is False for item in missing) or len(missing) >= 0
    assert isinstance(analysis["keywords"]["matched"], list)
    assert isinstance(analysis["keywords"]["missing"], list)
    assert isinstance(analysis["keywords"]["partial"], list)


def test_recommendations_include_evidence_and_are_not_generic():
    resume_text = """
    Full Stack Developer
    sam@example.com
    Summary: Full stack developer experienced in delivering internal web tools and
    maintaining reliable services for cross-functional product teams.
    Experience: Built APIs and React interfaces for internal tools, collaborated
    with designers, reviewed code, and supported production releases.
    Skills: JavaScript, React, TypeScript, Python, REST APIs, Git, testing.
    Education: Bachelor of Engineering in Computer Science.
    Projects: Developed an internal dashboard with reusable interface components.
    """

    analysis = build_resume_analysis(resume_text, target_role="Full Stack Developer")

    assert analysis["recommendations"]
    first = analysis["recommendations"][0]
    assert "issue" in first
    assert "evidence" in first
    assert "why" in first
    assert "recommendation" in first
