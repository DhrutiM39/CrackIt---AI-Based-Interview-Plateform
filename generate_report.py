"""
Generate the complete AIIPP academic project report.
CrackIt - AI-Based Interview Preparation Platform
DEPSTAR, CHARUSAT, Academic Year 2026-27
"""

import io
import os
from copy import deepcopy

from docx import Document
from docx.shared import Pt, Inches, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH, WD_LINE_SPACING
from docx.enum.table import WD_ALIGN_VERTICAL, WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn
from docx.oxml import OxmlElement
import docx.opc.constants

OUTPUT_DIR = r"d:\AI Based interview preparation plateform\Final_Report"
OUTPUT_DOCX = os.path.join(OUTPUT_DIR, "AIIPP_Final_Project_Report.docx")

# ─────────────────────────────────────────────
# HELPERS
# ─────────────────────────────────────────────

def set_page_margins(doc, left=1.25, right=1.0, top=1.0, bottom=1.0):
    """Set page margins (inches) for the default section."""
    section = doc.sections[0]
    section.page_width  = Inches(8.5)
    section.page_height = Inches(11)
    section.left_margin   = Inches(left)
    section.right_margin  = Inches(right)
    section.top_margin    = Inches(top)
    section.bottom_margin = Inches(bottom)


def add_header_footer(doc, project_id="24DCS057 & 24DCS029"):
    """Add header and footer to every section."""
    for section in doc.sections:
        # ── Header ──────────────────────────────
        header = section.header
        header.is_linked_to_previous = False
        hp = header.paragraphs[0] if header.paragraphs else header.add_paragraph()
        hp.clear()
        hp.alignment = WD_ALIGN_PARAGRAPH.LEFT
        run = hp.add_run(project_id)
        run.font.name = "Times New Roman"
        run.font.size = Pt(10)

        # ── Footer ──────────────────────────────
        footer = section.footer
        footer.is_linked_to_previous = False
        # Clear existing
        for para in footer.paragraphs:
            para.clear()

        fp = footer.paragraphs[0] if footer.paragraphs else footer.add_paragraph()
        fp.clear()

        # Use a table for three-column footer
        tbl = OxmlElement("w:tbl")
        tr = OxmlElement("w:tr")
        # Left cell - DEPSTAR
        tc_l = OxmlElement("w:tc")
        p_l = OxmlElement("w:p")
        r_l = OxmlElement("w:r")
        rpr_l = OxmlElement("w:rPr")
        sz_l = OxmlElement("w:sz"); sz_l.set(qn("w:val"), "20")
        rFonts_l = OxmlElement("w:rFonts"); rFonts_l.set(qn("w:ascii"), "Times New Roman")
        rpr_l.append(sz_l); rpr_l.append(rFonts_l)
        r_l.append(rpr_l)
        t_l = OxmlElement("w:t"); t_l.text = "DEPSTAR"
        r_l.append(t_l); p_l.append(r_l); tc_l.append(p_l)
        # Center cell - page number
        tc_c = OxmlElement("w:tc")
        p_c = OxmlElement("w:p")
        ppr_c = OxmlElement("w:pPr"); jc_c = OxmlElement("w:jc"); jc_c.set(qn("w:val"), "center"); ppr_c.append(jc_c)
        p_c.append(ppr_c)
        r_c = OxmlElement("w:r")
        fldChar_begin = OxmlElement("w:fldChar"); fldChar_begin.set(qn("w:fldCharType"), "begin")
        r_c.append(fldChar_begin)
        r_c2 = OxmlElement("w:r")
        instrText = OxmlElement("w:instrText"); instrText.text = " PAGE "; instrText.set(qn("xml:space"), "preserve")
        r_c2.append(instrText)
        r_c3 = OxmlElement("w:r")
        fldChar_end = OxmlElement("w:fldChar"); fldChar_end.set(qn("w:fldCharType"), "end")
        r_c3.append(fldChar_end)
        p_c.append(r_c); p_c.append(r_c2); p_c.append(r_c3)
        tc_c.append(p_c)
        # Right cell
        tc_r = OxmlElement("w:tc")
        p_r = OxmlElement("w:p")
        ppr_r = OxmlElement("w:pPr"); jc_r = OxmlElement("w:jc"); jc_r.set(qn("w:val"), "right"); ppr_r.append(jc_r)
        p_r.append(ppr_r)
        r_r = OxmlElement("w:r")
        rpr_r = OxmlElement("w:rPr")
        sz_r = OxmlElement("w:sz"); sz_r.set(qn("w:val"), "20")
        rFonts_r = OxmlElement("w:rFonts"); rFonts_r.set(qn("w:ascii"), "Times New Roman")
        rpr_r.append(sz_r); rpr_r.append(rFonts_r)
        r_r.append(rpr_r)
        t_r = OxmlElement("w:t"); t_r.text = "Department of Computer Science & Engineering"
        r_r.append(t_r); p_r.append(r_r); tc_r.append(p_r)

        tr.append(tc_l); tr.append(tc_c); tr.append(tc_r)
        tbl.append(tr)
        fp._p.append(tbl)


def set_paragraph_spacing(para, space_before=0, space_after=12, line_spacing=1.5):
    """Helper to set paragraph spacing."""
    pf = para.paragraph_format
    pf.space_before = Pt(space_before)
    pf.space_after  = Pt(space_after)
    pf.line_spacing_rule = WD_LINE_SPACING.MULTIPLE
    pf.line_spacing = line_spacing


def add_chapter_heading(doc, number, title):
    """Add a chapter heading in Times New Roman 16pt Bold All-Caps."""
    para = doc.add_paragraph()
    para.alignment = WD_ALIGN_PARAGRAPH.LEFT
    set_paragraph_spacing(para, space_before=24, space_after=12)
    run = para.add_run(f"CHAPTER {number}: {title.upper()}")
    run.bold = True
    run.font.name = "Times New Roman"
    run.font.size = Pt(16)
    run.font.color.rgb = RGBColor(0, 0, 0)
    return para


def add_section_heading(doc, number, title):
    """Add a section heading in Times New Roman 14pt Bold All-Caps."""
    para = doc.add_paragraph()
    para.alignment = WD_ALIGN_PARAGRAPH.LEFT
    set_paragraph_spacing(para, space_before=18, space_after=6)
    run = para.add_run(f"{number}   {title.upper()}")
    run.bold = True
    run.font.name = "Times New Roman"
    run.font.size = Pt(14)
    run.font.color.rgb = RGBColor(0, 0, 0)
    return para


def add_subsection_heading(doc, number, title):
    """Add a subsection heading in Times New Roman 12pt Bold Title-Case."""
    para = doc.add_paragraph()
    para.alignment = WD_ALIGN_PARAGRAPH.LEFT
    set_paragraph_spacing(para, space_before=12, space_after=4)
    run = para.add_run(f"{number}   {title}")
    run.bold = True
    run.font.name = "Times New Roman"
    run.font.size = Pt(12)
    run.font.color.rgb = RGBColor(0, 0, 0)
    return para


def add_body_text(doc, text):
    """Add a body paragraph in Times New Roman 12pt, justified, 1.5 line spacing."""
    para = doc.add_paragraph()
    para.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
    set_paragraph_spacing(para, space_before=0, space_after=12, line_spacing=1.5)
    run = para.add_run(text)
    run.font.name = "Times New Roman"
    run.font.size = Pt(12)
    run.font.color.rgb = RGBColor(0, 0, 0)
    return para


def add_bullet(doc, text, level=0):
    """Add a bullet point."""
    para = doc.add_paragraph(style="List Bullet")
    para.paragraph_format.left_indent = Inches(0.25 + 0.25 * level)
    para.paragraph_format.space_before = Pt(0)
    para.paragraph_format.space_after = Pt(4)
    para.paragraph_format.line_spacing_rule = WD_LINE_SPACING.SINGLE
    run = para.add_run(text)
    run.font.name = "Times New Roman"
    run.font.size = Pt(12)
    run.font.color.rgb = RGBColor(0, 0, 0)
    return para


def add_figure_caption(doc, fig_num, title):
    """Add a figure caption below a figure."""
    para = doc.add_paragraph()
    para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    set_paragraph_spacing(para, space_before=4, space_after=12)
    run = para.add_run(f"Fig. {fig_num}   {title}")
    run.bold = False
    run.italic = True
    run.font.name = "Times New Roman"
    run.font.size = Pt(11)
    return para


def add_table_caption(doc, tbl_num, title):
    """Add a table caption above a table."""
    para = doc.add_paragraph()
    para.alignment = WD_ALIGN_PARAGRAPH.CENTER
    set_paragraph_spacing(para, space_before=12, space_after=4)
    run = para.add_run(f"Table {tbl_num}   {title}")
    run.bold = True
    run.font.name = "Times New Roman"
    run.font.size = Pt(11)
    return para


def add_simple_table(doc, headers, rows, caption_num=None, caption_title=None):
    """Add a simple bordered table with header row."""
    if caption_num and caption_title:
        add_table_caption(doc, caption_num, caption_title)

    tbl = doc.add_table(rows=1+len(rows), cols=len(headers))
    tbl.style = "Table Grid"
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER

    # Header row
    hdr = tbl.rows[0]
    hdr.height = Inches(0.3)
    for i, h in enumerate(headers):
        cell = hdr.cells[i]
        cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
        p = cell.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(h)
        r.bold = True
        r.font.name = "Times New Roman"
        r.font.size = Pt(11)
        # Grey background for header
        shading = OxmlElement("w:shd")
        shading.set(qn("w:val"), "clear")
        shading.set(qn("w:color"), "auto")
        shading.set(qn("w:fill"), "D9D9D9")
        cell._tc.get_or_add_tcPr().append(shading)

    # Data rows
    for ri, row_data in enumerate(rows):
        row = tbl.rows[ri + 1]
        for ci, val in enumerate(row_data):
            cell = row.cells[ci]
            p = cell.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            r = p.add_run(str(val))
            r.font.name = "Times New Roman"
            r.font.size = Pt(11)

    doc.add_paragraph()  # spacing after table
    return tbl


def add_page_break(doc):
    doc.add_page_break()


# ─────────────────────────────────────────────
# COVER PAGE
# ─────────────────────────────────────────────

def build_cover_page(doc):
    # Institute name
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("Devang Patel Institute of Advance Technology and Research (DEPSTAR)")
    r.bold = True; r.font.name = "Times New Roman"; r.font.size = Pt(16)

    p2 = doc.add_paragraph()
    p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r2 = p2.add_run("Faculty of Technology & Engineering (FTE), CHARUSAT")
    r2.bold = True; r2.font.name = "Times New Roman"; r2.font.size = Pt(14)

    p3 = doc.add_paragraph()
    p3.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r3 = p3.add_run("Changa, Ta. Petlad, Dist. Anand - 388 421, Gujarat, India")
    r3.font.name = "Times New Roman"; r3.font.size = Pt(12)

    doc.add_paragraph()

    # Department
    p4 = doc.add_paragraph()
    p4.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r4 = p4.add_run("Department of Computer Science & Engineering")
    r4.bold = True; r4.font.name = "Times New Roman"; r4.font.size = Pt(14)

    doc.add_paragraph()
    doc.add_paragraph()

    # Report title
    p5 = doc.add_paragraph()
    p5.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r5 = p5.add_run("PROJECT REPORT")
    r5.bold = True; r5.font.name = "Times New Roman"; r5.font.size = Pt(18)

    p6 = doc.add_paragraph()
    p6.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r6 = p6.add_run("on")
    r6.font.name = "Times New Roman"; r6.font.size = Pt(14)

    doc.add_paragraph()

    # Project title box
    p7 = doc.add_paragraph()
    p7.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r7 = p7.add_run("CrackIt - AI-Based Interview Preparation Platform")
    r7.bold = True; r7.font.name = "Times New Roman"; r7.font.size = Pt(18)

    doc.add_paragraph()

    p8 = doc.add_paragraph()
    p8.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r8 = p8.add_run("(Project - III  |  CE 363  |  Semester V)")
    r8.font.name = "Times New Roman"; r8.font.size = Pt(13)

    doc.add_paragraph()
    doc.add_paragraph()

    # Submitted by
    p9 = doc.add_paragraph()
    p9.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r9 = p9.add_run("Submitted by")
    r9.bold = True; r9.font.name = "Times New Roman"; r9.font.size = Pt(13)

    p10 = doc.add_paragraph()
    p10.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r10 = p10.add_run("Dhruti Movaliya  (Enrollment No.: 24DCS057)")
    r10.font.name = "Times New Roman"; r10.font.size = Pt(13)

    p11 = doc.add_paragraph()
    p11.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r11 = p11.add_run("Dhrupal Godhani  (Enrollment No.: 24DCS029)")
    r11.font.name = "Times New Roman"; r11.font.size = Pt(13)

    doc.add_paragraph()

    # Guides
    p12 = doc.add_paragraph()
    p12.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r12 = p12.add_run("Under the Guidance of")
    r12.bold = True; r12.font.name = "Times New Roman"; r12.font.size = Pt(13)

    p13 = doc.add_paragraph()
    p13.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r13 = p13.add_run("Internal Guide: Mr. Sandeep Maheta")
    r13.font.name = "Times New Roman"; r13.font.size = Pt(13)

    p14 = doc.add_paragraph()
    p14.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r14 = p14.add_run("External Guide: Mr. Pratham Thacker")
    r14.font.name = "Times New Roman"; r14.font.size = Pt(13)

    doc.add_paragraph()
    doc.add_paragraph()

    p15 = doc.add_paragraph()
    p15.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r15 = p15.add_run("Academic Year: 2026-27")
    r15.bold = True; r15.font.name = "Times New Roman"; r15.font.size = Pt(13)

    add_page_break(doc)


# ─────────────────────────────────────────────
# CANDIDATE CERTIFICATE
# ─────────────────────────────────────────────

def build_certificate(doc, student_name, student_id):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("CANDIDATE CERTIFICATE")
    r.bold = True; r.font.name = "Times New Roman"; r.font.size = Pt(16)
    set_paragraph_spacing(p, space_before=0, space_after=24)

    doc.add_paragraph()

    body = (
        f"This is to certify that the report entitled CrackIt - AI-Based Interview Preparation "
        f"Platform, a bonafide work carried out by {student_name} ({student_id}) under the "
        f"guidance and supervision of Mr. Sandeep Maheta for the subject Project-III (CE363) of "
        f"5th Semester of Bachelor of Technology in Computer Science and Engineering at Devang Patel "
        f"Institute of Advance Technology and Research (DEPSTAR), Faculty of Technology and "
        f"Engineering - CHARUSAT, Gujarat."
    )
    add_body_text(doc, body)

    doc.add_paragraph()

    add_body_text(
        doc,
        "To the best of my knowledge and belief, this work embodies the work of the candidate "
        "himself/herself, has duly been completed, and fulfills the requirement of the ordinance "
        "relating to the B.Tech. Degree of the University and is up to the standard in respect of "
        "content, presentation, and language for being referred to the examiner."
    )

    doc.add_paragraph()
    doc.add_paragraph()
    doc.add_paragraph()

    # Signature block
    tbl = doc.add_table(rows=1, cols=2)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    c1 = tbl.cell(0, 0)
    c2 = tbl.cell(0, 1)
    for c, lbl in [(c1, "Internal Guide\nMr. Sandeep Maheta\nDEPSTAR, CHARUSAT"),
                   (c2, "Head of Department\nDepartment of Computer Science & Engineering\nDEPSTAR, CHARUSAT")]:
        p = c.paragraphs[0]
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        r = p.add_run(lbl)
        r.font.name = "Times New Roman"
        r.font.size = Pt(12)

    doc.add_paragraph()
    p2 = doc.add_paragraph()
    p2.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r2 = p2.add_run("Devang Patel Institute of Advance Technology and Research (DEPSTAR)\n"
                    "Faculty of Technology & Engineering, CHARUSAT\n"
                    "At: Changa, Ta. Petlad, Dist. Anand, PIN: 388 421, Gujarat")
    r2.font.name = "Times New Roman"; r2.font.size = Pt(11)
    p2.alignment = WD_ALIGN_PARAGRAPH.CENTER

    add_page_break(doc)


# ─────────────────────────────────────────────
# CANDIDATE DECLARATION
# ─────────────────────────────────────────────

def build_declaration(doc):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("DECLARATION BY THE CANDIDATES")
    r.bold = True; r.font.name = "Times New Roman"; r.font.size = Pt(16)
    set_paragraph_spacing(p, space_before=0, space_after=24)

    doc.add_paragraph()

    body = (
        "We hereby declare that the project report entitled CrackIt - AI-Based Interview "
        "Preparation Platform, submitted by us to Devang Patel Institute of Advance Technology and "
        "Research (DEPSTAR), Changa, in partial fulfilment of the requirements for the award of the "
        "degree of B.Tech in Computer Science and Engineering, from the Department of Computer Science "
        "and Engineering, DEPSTAR, FTE, is a record of bonafide Project-III (CE363) carried out by us "
        "under the guidance of Mr. Sandeep Maheta. We further declare that the work carried out and "
        "documented in this project report has not been submitted anywhere else either in part or in "
        "full and it is the original work for the award of any other degree or diploma in this "
        "institute or any other institute or university."
    )
    add_body_text(doc, body)

    doc.add_paragraph()
    doc.add_paragraph()
    doc.add_paragraph()

    # Signature block
    tbl = doc.add_table(rows=2, cols=2)
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    labels = [
        ("Signature:", "Signature:"),
        ("Dhruti Movaliya (24DCS057)", "Dhrupal Godhani (24DCS029)"),
    ]
    for ri, row_labels in enumerate(labels):
        for ci, lbl in enumerate(row_labels):
            c = tbl.cell(ri, ci)
            p = c.paragraphs[0]
            p.alignment = WD_ALIGN_PARAGRAPH.LEFT
            r = p.add_run(lbl)
            r.font.name = "Times New Roman"
            r.font.size = Pt(12)
            if ri == 1:
                r.bold = True

    doc.add_paragraph()
    doc.add_paragraph()

    add_body_text(
        doc,
        "This is to certify that the above statement made by the candidates is correct to the best "
        "of my knowledge."
    )

    doc.add_paragraph()

    p3 = doc.add_paragraph()
    p3.alignment = WD_ALIGN_PARAGRAPH.LEFT
    r3 = p3.add_run("Internal Guide: Mr. Sandeep Maheta")
    r3.font.name = "Times New Roman"; r3.font.size = Pt(12)

    add_page_break(doc)


# ─────────────────────────────────────────────
# TABLE OF CONTENTS (manual - auto-update on open)
# ─────────────────────────────────────────────

def build_toc(doc):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("TABLE OF CONTENTS")
    r.bold = True; r.font.name = "Times New Roman"; r.font.size = Pt(16)
    set_paragraph_spacing(p, space_before=0, space_after=24)

    toc_entries = [
        ("Abstract", ""),
        ("Chapter 1: Introduction", ""),
        ("    1.1  Background and Context", ""),
        ("    1.2  Problem Statement and Motivation", ""),
        ("    1.3  Objectives", ""),
        ("    1.4  Scope of the Project", ""),
        ("    1.5  Intended Users", ""),
        ("    1.6  Organization of the Report", ""),
        ("Chapter 2: Literature Review", ""),
        ("    2.1  Existing Platforms and Their Limitations", ""),
        ("    2.2  Relevant Research and Technologies", ""),
        ("    2.3  Research Gap and Justification", ""),
        ("Chapter 3: System Analysis", ""),
        ("    3.1  Existing System and Limitations", ""),
        ("    3.2  Proposed System", ""),
        ("    3.3  Functional Requirements", ""),
        ("    3.4  Non-Functional Requirements", ""),
        ("    3.5  User Roles and Use Cases", ""),
        ("    3.6  Hardware and Software Requirements", ""),
        ("    3.7  Constraints and Assumptions", ""),
        ("Chapter 4: Technology Stack", ""),
        ("    4.1  Frontend Technologies", ""),
        ("    4.2  Backend Technologies", ""),
        ("    4.3  Database and Storage", ""),
        ("    4.4  Artificial Intelligence Layer", ""),
        ("    4.5  Development and Deployment Tools", ""),
        ("Chapter 5: System Design", ""),
        ("    5.1  System Architecture", ""),
        ("    5.2  Module Overview", ""),
        ("    5.3  Use Case Diagram", ""),
        ("    5.4  Data Flow Diagrams", ""),
        ("    5.5  Entity-Relationship Diagram", ""),
        ("    5.6  Sequence Diagrams", ""),
        ("    5.7  Database Design", ""),
        ("Chapter 6: Testing", ""),
        ("    6.1  Testing Strategy", ""),
        ("    6.2  Test Cases", ""),
        ("    6.3  Testing Results and Coverage", ""),
        ("Chapter 7: Results", ""),
        ("    7.1  Module-Wise Outcomes", ""),
        ("    7.2  Application Interfaces", ""),
        ("Chapter 8: Challenges Faced", ""),
        ("Chapter 9: Conclusion and Future Scope", ""),
        ("    9.1  Conclusion", ""),
        ("    9.2  Future Scope", ""),
        ("References", ""),
        ("Appendices", ""),
        ("    Appendix A: Database Schema Tables", ""),
        ("    Appendix B: API Endpoint Summary", ""),
        ("    Appendix C: Abbreviations and Glossary", ""),
    ]

    for entry, page in toc_entries:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.LEFT
        p.paragraph_format.space_before = Pt(0)
        p.paragraph_format.space_after = Pt(4)
        p.paragraph_format.line_spacing_rule = WD_LINE_SPACING.SINGLE
        indent = len(entry) - len(entry.lstrip())
        is_chapter = entry.strip().startswith("Chapter") or entry.strip() in ["Abstract", "References", "Appendices"]
        r = p.add_run(entry)
        r.font.name = "Times New Roman"
        r.font.size = Pt(12)
        r.bold = is_chapter
        if indent > 0:
            p.paragraph_format.left_indent = Inches(0.3)

    add_page_break(doc)


# ─────────────────────────────────────────────
# ABSTRACT
# ─────────────────────────────────────────────

def build_abstract(doc):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("ABSTRACT")
    r.bold = True; r.font.name = "Times New Roman"; r.font.size = Pt(16)
    set_paragraph_spacing(p, space_before=0, space_after=24)

    text = (
        "The growing demand for systematic and personalized interview preparation has created a need for "
        "intelligent platforms that go beyond static question banks and generic practice sessions. "
        "CrackIt is an AI-Based Interview Preparation Platform designed to provide students, fresh "
        "graduates, and working professionals with a comprehensive, data-driven environment for technical "
        "and non-technical interview readiness. The platform addresses the lack of objective, personalized "
        "feedback that characterizes most existing preparation tools."
        "\n\n"
        "The system integrates Google Gemini, a state-of-the-art large language model, with a full-stack "
        "architecture comprising a React 18 frontend, a FastAPI Python backend, and a Supabase-managed "
        "PostgreSQL database. The platform provides ten core functional modules: user management and "
        "authentication, AI-powered resume analysis with ATS scoring, LinkedIn profile evaluation, "
        "project and GitHub repository analysis, subject-wise preparation covering DSA, DBMS, OS, CN, "
        "OOP, SE, and Web Development, domain-wise career-track preparation for eight professional "
        "domains, chat-based AI mock interviews, multi-dimensional post-interview evaluation and feedback "
        "reports, personalized weekly learning roadmaps, and a comprehensive dashboard with progress "
        "analytics."
        "\n\n"
        "The backend is implemented with structured prompt engineering, Pydantic-validated AI response "
        "schemas, Row-Level Security policies in PostgreSQL, and JWT-based authentication via Supabase "
        "Auth. A subject-ingestion pipeline processes NPTEL video transcripts and PDF materials through "
        "Gemini to populate the curriculum database automatically. Test cases covering the interview "
        "lifecycle, resume service, domain exploration, and subject ingestion are implemented using pytest "
        "and demonstrate core functionality. The platform is designed for deployment on Vercel and Render "
        "with Supabase as the backend-as-a-service infrastructure. CrackIt represents a practical, "
        "scalable approach to AI-augmented career preparation that bridges the gap between academic "
        "curricula and industry expectations."
    )
    add_body_text(doc, text)
    add_page_break(doc)


# ─────────────────────────────────────────────
# CHAPTER 1: INTRODUCTION
# ─────────────────────────────────────────────

def build_chapter1(doc):
    add_chapter_heading(doc, 1, "INTRODUCTION")

    add_section_heading(doc, "1.1", "Background and Context")
    add_body_text(doc,
        "The rapid expansion of the technology sector has intensified competition for software "
        "engineering and data science positions. Candidates are required to demonstrate proficiency "
        "across multiple dimensions simultaneously, encompassing technical knowledge of algorithms and "
        "data structures, practical familiarity with frameworks and tools, communication skills, and "
        "problem-solving capability under pressure. Traditional preparation methods, including textbooks, "
        "coaching institutes, and peer mock interviews, are characterized by inconsistency, limited "
        "availability, and the absence of objective, data-driven feedback."
    )
    add_body_text(doc,
        "The proliferation of large language models (LLMs) and generative artificial intelligence has "
        "opened new possibilities for automated evaluation, personalized content generation, and "
        "intelligent tutoring. Platforms such as InterviewBit, LeetCode, and Pramp offer partial "
        "solutions - question banks, coding challenges, or peer-to-peer mock sessions - but none "
        "integrates resume analysis, LinkedIn optimization, project evaluation, structured learning, "
        "and AI-driven mock interviews within a single coherent system."
    )

    add_section_heading(doc, "1.2", "Problem Statement and Motivation")
    add_body_text(doc,
        "Interview preparation is a multi-dimensional challenge. A candidate's success depends not only "
        "on technical knowledge but also on the quality of their resume, the strength of their LinkedIn "
        "profile, the quality of the projects they present, their domain-specific expertise, and their "
        "ability to communicate clearly under interview conditions. Existing tools address these "
        "dimensions in isolation, forcing candidates to use multiple disconnected platforms, each "
        "providing only partial guidance."
    )
    add_body_text(doc,
        "Moreover, feedback from existing platforms is largely generic. Resume checkers provide keyword "
        "counts without contextual analysis. Mock interview platforms offer questions without evaluating "
        "answer quality in a structured, rubric-driven manner. Learning platforms provide content "
        "without adapting to individual skill gaps. CrackIt is motivated by the need for a unified, "
        "AI-augmented system that evaluates every dimension of a candidate's readiness and provides "
        "personalized, actionable guidance."
    )

    add_section_heading(doc, "1.3", "Objectives")
    add_body_text(doc, "The primary objectives of the CrackIt platform are as follows:")
    bullets = [
        "To provide an AI-powered resume analysis module that computes an ATS compatibility score, "
        "extracts skills, identifies gaps, and generates a downloadable improvement report.",
        "To analyze LinkedIn profiles using Gemini and provide structured, section-wise feedback on "
        "headline, About section, experience, skills, and keyword density.",
        "To evaluate user projects by combining description analysis with GitHub repository metadata "
        "and generating technology detection and quality scoring.",
        "To offer subject-wise preparation for seven core computer science subjects with topic-level "
        "content, AI-generated explanations, quizzes, and progress tracking.",
        "To deliver domain-wise career-track preparation for eight professional domains, including "
        "roadmap generation and a domain-specific question bank.",
        "To conduct configurable, chat-based AI mock interviews with Gemini acting as the interviewer "
        "across behavioral, technical, and coding question categories.",
        "To generate multi-dimensional post-interview evaluation reports with communication, technical, "
        "and confidence scores, strengths, weaknesses, and downloadable PDFs.",
        "To produce personalized weekly learning roadmaps derived from skill-gap analysis.",
        "To present a unified dashboard aggregating KPIs, charts, achievements, and notifications.",
    ]
    for b in bullets:
        add_bullet(doc, b)

    add_section_heading(doc, "1.4", "Scope of the Project")
    add_body_text(doc,
        "The scope of CrackIt, as defined in the Software Requirements Specification (SRS-AIIPP-2026-001), "
        "encompasses ten major functional modules delivered as a responsive web application. The system "
        "operates as a cloud-deployed, three-tier client-server application with a dedicated AI "
        "integration layer. The platform targets desktop and tablet viewports primarily, with "
        "responsive design extending to mobile devices."
    )
    add_body_text(doc,
        "Features explicitly outside the scope of Version 1.0 include native mobile applications, "
        "live voice or video AI interviews, a real-time integrated coding execution sandbox, direct "
        "integration with employer applicant tracking systems, payment and subscription commerce, and "
        "multilingual content beyond English."
    )

    add_section_heading(doc, "1.5", "Intended Users")
    add_body_text(doc,
        "CrackIt is designed for three primary user classes. Students at the undergraduate or "
        "postgraduate level benefit from subject-wise preparation, mock interviews, and roadmap "
        "generation during academic semesters. Fresh graduates in an active job-seeking phase gain "
        "most from resume optimization, LinkedIn improvement, and targeted interview practice. "
        "Working professionals seeking role transitions use domain-specific advanced questions, "
        "project review, and career-switch roadmaps. An administrator user class manages users, "
        "moderates content, and monitors system usage."
    )

    add_section_heading(doc, "1.6", "Organization of the Report")
    add_body_text(doc,
        "The remainder of this report is organized as follows. Chapter 2 reviews existing platforms, "
        "relevant research, and the gap that motivates this project. Chapter 3 presents a detailed "
        "system analysis including functional and non-functional requirements. Chapter 4 describes the "
        "technology stack. Chapter 5 covers the complete system design including architecture, diagrams, "
        "and database design. Chapter 6 documents the testing approach and test cases. Chapter 7 "
        "presents results and application interfaces. Chapter 8 discusses challenges faced during "
        "development. Chapter 9 concludes the report and outlines future scope. References and "
        "appendices follow."
    )
    add_page_break(doc)


# ─────────────────────────────────────────────
# CHAPTER 2: LITERATURE REVIEW
# ─────────────────────────────────────────────

def build_chapter2(doc):
    add_chapter_heading(doc, 2, "LITERATURE REVIEW")

    add_section_heading(doc, "2.1", "Existing Platforms and Their Limitations")
    add_body_text(doc,
        "Several platforms currently address aspects of interview preparation, though none provides "
        "the integrated, AI-powered experience that CrackIt proposes. Understanding their capabilities "
        "and limitations establishes the gap that this project fills."
    )

    add_subsection_heading(doc, "2.1.1", "LeetCode")
    add_body_text(doc,
        "LeetCode [1] is a widely used platform offering a coding problem repository categorized by "
        "difficulty and topic, along with timed contest environments and company-specific question "
        "sets. Its primary strength lies in algorithmic practice with an execution sandbox. However, "
        "LeetCode does not analyze resumes, evaluate LinkedIn profiles, conduct behavioral interviews, "
        "generate personalized roadmaps, or provide subject-wise academic preparation. Its feedback is "
        "limited to test-case pass/fail metrics with no qualitative evaluation of communication or "
        "problem-solving approach."
    )

    add_subsection_heading(doc, "2.1.2", "InterviewBit")
    add_body_text(doc,
        "InterviewBit [2] combines structured learning tracks, coding problems, and a mock interview "
        "scheduling system through peer-to-peer sessions. While its curated learning paths are valuable, "
        "the platform relies on human peers for mock interviews, introducing variability and availability "
        "constraints. Resume feedback and LinkedIn optimization are absent, and AI-driven evaluation is "
        "limited to automated code assessment rather than conversational interview analysis."
    )

    add_subsection_heading(doc, "2.1.3", "Pramp")
    add_body_text(doc,
        "Pramp [3] provides peer-to-peer mock technical interviews via a browser-based video and code "
        "editor environment. The platform's peer-matching model enables realistic interview practice but "
        "suffers from scheduling constraints and inconsistent feedback quality that depends entirely on "
        "the peer interviewer's expertise. There is no AI involvement in question generation, answer "
        "evaluation, or personalized recommendation."
    )

    add_subsection_heading(doc, "2.1.4", "Resume.io and Zety")
    add_body_text(doc,
        "Resume builders such as Resume.io and Zety [4] provide templates and basic ATS scoring based "
        "on keyword matching. Their feedback is generic and rule-based, lacking the contextual "
        "understanding that a large language model can provide. They do not integrate with learning "
        "modules, mock interviews, or career roadmaps."
    )

    add_section_heading(doc, "2.2", "Relevant Research and Technologies")

    add_subsection_heading(doc, "2.2.1", "Large Language Models in Education")
    add_body_text(doc,
        "Research by Brown et al. [5] demonstrated that large language models exhibit strong few-shot "
        "learning capability and can generate contextually appropriate questions, evaluate textual "
        "answers, and produce structured feedback when provided with carefully engineered prompts. "
        "Subsequent work on prompt engineering by Wei et al. [6] established chain-of-thought "
        "prompting as an effective technique for eliciting structured reasoning from LLMs, a technique "
        "relevant to generating interview questions and evaluating candidate responses in this project."
    )

    add_subsection_heading(doc, "2.2.2", "Applicant Tracking Systems and Resume Analysis")
    add_body_text(doc,
        "Applicant Tracking Systems (ATS) filter resumes using keyword matching, layout parsing, and "
        "section detection algorithms before human review. Research by industry practitioners has shown "
        "that over 70% of resumes are eliminated by ATS before reaching a recruiter [7]. AI-driven "
        "resume analysis using LLMs offers a significant improvement over rule-based ATS scoring by "
        "understanding contextual relevance of skills, detecting implicit experience, and generating "
        "actionable improvement suggestions."
    )

    add_subsection_heading(doc, "2.2.3", "FastAPI and Modern API Design")
    add_body_text(doc,
        "FastAPI [8], developed by Tiangolo, is a high-performance Python web framework based on "
        "standard type hints. Its use of Pydantic for request and response validation, asynchronous "
        "execution via ASGI, and automatic OpenAPI documentation generation makes it suitable for "
        "AI-integrated backend services where response latency, data validation, and API discoverability "
        "are critical. FastAPI's dependency injection system simplifies JWT authentication middleware "
        "and database session management."
    )

    add_subsection_heading(doc, "2.2.4", "Supabase as Backend-as-a-Service")
    add_body_text(doc,
        "Supabase [9] provides a managed PostgreSQL database, JWT-based authentication, object storage, "
        "and Row-Level Security policies through a unified cloud platform. Its combination of Postgres "
        "native features (JSONB, triggers, functions) with a developer-friendly REST and real-time API "
        "makes it appropriate for a web application requiring both relational data integrity and "
        "rapid development. The Row-Level Security model in Supabase enables per-user data isolation "
        "without application-level filtering, reducing the risk of data leakage."
    )

    add_subsection_heading(doc, "2.2.5", "Google Gemini API")
    add_body_text(doc,
        "Google Gemini [10] is a family of multimodal generative AI models accessible through the "
        "Gemini API. The models support structured JSON output, long-context understanding, and "
        "instruction-following suitable for complex prompt engineering tasks such as resume analysis, "
        "interview question generation, and multi-dimensional answer evaluation. The API's support for "
        "response schemas validated against Pydantic models enables the backend to reliably extract "
        "structured data from AI responses, improving system robustness."
    )

    add_section_heading(doc, "2.3", "Research Gap and Justification")
    add_body_text(doc,
        "The review of existing platforms and research reveals a consistent gap: no current platform "
        "integrates AI-powered resume analysis, LinkedIn profile optimization, project evaluation, "
        "subject-wise academic preparation, domain-wise career tracking, AI mock interviews, "
        "evaluation reports, and personalized roadmaps within a single system. Each existing solution "
        "addresses one or two of these dimensions while leaving the remainder unaddressed."
    )
    add_body_text(doc,
        "Research on AI in education confirms that personalized, feedback-rich learning environments "
        "improve outcomes compared to static content consumption. CrackIt addresses this gap by "
        "applying LLM-powered analysis and generation across all major dimensions of interview "
        "preparation within a unified, authenticated, and persistent web application."
    )
    add_page_break(doc)


# ─────────────────────────────────────────────
# CHAPTER 3: SYSTEM ANALYSIS
# ─────────────────────────────────────────────

def build_chapter3(doc):
    add_chapter_heading(doc, 3, "SYSTEM ANALYSIS")

    add_section_heading(doc, "3.1", "Existing System and Limitations")
    add_body_text(doc,
        "Existing interview preparation solutions suffer from several fundamental limitations when "
        "evaluated against the comprehensive needs of a modern job applicant."
    )
    bullets = [
        "Fragmentation: A candidate must use separate tools for resume improvement, LinkedIn "
        "optimization, coding practice, and mock interviews, with no shared context between platforms.",
        "Generic feedback: Rule-based ATS checkers and algorithmic graders lack the contextual "
        "intelligence to evaluate communication quality, answer completeness, or narrative coherence.",
        "Peer dependency: Platforms relying on peer mock interviews introduce scheduling friction and "
        "inconsistent feedback quality.",
        "No personalization: Most platforms do not adapt content difficulty or recommendations based "
        "on an individual user's demonstrated skill level or identified gaps.",
        "Absence of roadmaps: Few platforms generate structured, time-bounded learning plans aligned "
        "to a user's target role and available weekly hours.",
    ]
    for b in bullets:
        add_bullet(doc, b)

    add_section_heading(doc, "3.2", "Proposed System")
    add_body_text(doc,
        "CrackIt is proposed as a unified, cloud-deployed, AI-powered web application that addresses "
        "all identified limitations through ten integrated functional modules. The system operates as "
        "a three-tier client-server application augmented by a dedicated AI integration layer. All AI "
        "processing is mediated by the backend service; the browser never communicates with the Gemini "
        "API directly."
    )
    add_body_text(doc,
        "The proposed system's complete end-to-end workflow proceeds as follows. A new user registers "
        "through the secure registration flow, which delegates account creation to Supabase Auth and "
        "dispatches an email verification link. Upon login, a JWT is issued and stored by the frontend. "
        "The authenticated user then engages with any combination of the ten modules depending on their "
        "preparation needs. All activities are persisted in the PostgreSQL database and aggregated on "
        "the dashboard, which displays KPIs, performance charts, recent activity, and personalized "
        "notifications."
    )

    add_section_heading(doc, "3.3", "Functional Requirements")
    add_body_text(doc,
        "The functional requirements are derived from the SRS (SRS-AIIPP-2026-001) and are organized "
        "by module. Table 3.1 presents a representative selection of high-priority functional "
        "requirements."
    )

    add_table_caption(doc, "3.1", "Selected Functional Requirements")
    headers = ["Req. ID", "Module", "Requirement", "Priority"]
    rows = [
        ("FR-UM-01", "User Management", "System shall allow guest to register using name, email, and password.", "High"),
        ("FR-UM-04", "User Management", "System shall authenticate users via email/password and issue a JWT.", "High"),
        ("FR-RA-01", "Resume Analyzer", "System shall accept resume uploads in PDF and DOCX formats.", "High"),
        ("FR-RA-04", "Resume Analyzer", "System shall compute an ATS score between 0 and 100.", "High"),
        ("FR-RA-07", "Resume Analyzer", "System shall render a downloadable PDF report.", "High"),
        ("FR-LA-04", "LinkedIn Analyzer", "System shall compute a profile strength score (0-100).", "High"),
        ("FR-PA-02", "Project Analyzer", "System shall fetch repository language breakdown.", "High"),
        ("FR-SP-01", "Subject Prep", "System shall list at least 7 subjects.", "High"),
        ("FR-SP-03", "Subject Prep", "System shall auto-grade quizzes and store scores.", "High"),
        ("FR-MI-01", "Mock Interview", "System shall allow users to configure role, difficulty, and duration.", "High"),
        ("FR-MI-02", "Mock Interview", "System shall generate context-aware questions.", "High"),
        ("FR-EV-01", "AI Evaluation", "System shall evaluate every completed session.", "High"),
        ("FR-EV-04", "AI Evaluation", "System shall produce a downloadable PDF report.", "High"),
        ("FR-RM-03", "Roadmap", "System shall generate a weekly plan.", "High"),
        ("FR-DB-01", "Dashboard", "System shall show daily goals and streak.", "High"),
    ]
    add_simple_table(doc, headers, rows)

    add_section_heading(doc, "3.4", "Non-Functional Requirements")
    add_body_text(doc,
        "Table 3.2 presents the non-functional requirements specified in the SRS, covering performance, "
        "security, usability, reliability, maintainability, and compliance."
    )

    add_table_caption(doc, "3.2", "Non-Functional Requirements")
    nfr_headers = ["ID", "Category", "Requirement", "Acceptance Criterion"]
    nfr_rows = [
        ("NFR-PERF-01", "Performance", "Dashboard loads in ≤ 3 seconds for 95% of requests.", "P95 latency ≤ 3 s @ 200 concurrent users"),
        ("NFR-PERF-02", "Performance", "REST APIs respond in ≤ 500 ms for non-AI requests.", "P95 latency ≤ 500 ms"),
        ("NFR-PERF-03", "Performance", "AI resume analysis completes in ≤ 30 seconds.", "Verified via load test"),
        ("NFR-SEC-01", "Security", "All traffic encrypted using TLS 1.2+.", "SSL Labs grade ≥ A"),
        ("NFR-SEC-02", "Security", "Passwords hashed with bcrypt cost ≥ 10.", "Config audit"),
        ("NFR-USE-01", "Usability", "UI operable without a manual for common tasks.", "SUS score ≥ 75"),
        ("NFR-AVL-01", "Availability", "99.5% monthly uptime.", "Uptime dashboard"),
        ("NFR-SCA-01", "Scalability", "Backend handles 500 concurrent users with horizontal scaling.", "Load-test proof"),
        ("NFR-COM-01", "Compliance", "GDPR data-subject rights supported.", "Legal review"),
    ]
    add_simple_table(doc, nfr_headers, nfr_rows)

    add_section_heading(doc, "3.5", "User Roles and Use Cases")
    add_body_text(doc,
        "The system supports four user roles. The Guest user may access only the landing page, login, "
        "and registration screens. The Registered User (Student, Graduate, or Professional) has access "
        "to all ten functional modules after email verification. The Administrator role has additional "
        "access to user management, content moderation, and AI cost dashboards. The System role "
        "encompasses automated background processes including the subject ingestion pipeline, nightly "
        "statistics aggregation, and notification dispatch."
    )
    add_body_text(doc,
        "Twelve primary use cases (UC-01 through UC-12) are defined in the SRS. These cover "
        "Registration, Login, Resume Analysis, LinkedIn Analysis, Project Analysis, Subject Preparation, "
        "Domain Preparation, Mock Interview, Evaluation Report, Roadmap Generation, Dashboard, and "
        "Admin User Management. Each use case specifies actors, preconditions, postconditions, main "
        "flow, alternative flows, and exception flows."
    )

    add_section_heading(doc, "3.6", "Hardware and Software Requirements")

    add_subsection_heading(doc, "3.6.1", "Client Hardware Requirements")
    add_table_caption(doc, "3.3", "Client Hardware Requirements")
    hw_headers = ["Component", "Minimum", "Recommended"]
    hw_rows = [
        ("Processor", "Dual-core 1.6 GHz", "Quad-core 2.5 GHz"),
        ("RAM", "4 GB", "8 GB"),
        ("Storage", "200 MB free", "1 GB free"),
        ("Display Resolution", "1280 × 720", "1920 × 1080"),
        ("Network", "2 Mbps", "10 Mbps"),
    ]
    add_simple_table(doc, hw_headers, hw_rows)

    add_subsection_heading(doc, "3.6.2", "Client Software Requirements")
    add_body_text(doc,
        "The application runs on Windows 10/11, macOS 12+, Linux (Ubuntu 20.04+), and current Android "
        "or iOS platforms. Supported browsers include Chrome ≥ 110, Firefox ≥ 110, Edge ≥ 110, and "
        "Safari ≥ 15. JavaScript must be enabled and cookies allowed."
    )

    add_section_heading(doc, "3.7", "Constraints and Assumptions")
    add_body_text(doc,
        "The implementation must use the mandated technology stack: React.js, Tailwind CSS, FastAPI, "
        "PostgreSQL/Supabase, and Google Gemini. All AI calls must be routed through the backend; the "
        "frontend must never call Gemini directly. All communication must use HTTPS with TLS 1.2 or "
        "higher. Resume file size is capped at 5 MB per upload. The system must be responsive across "
        "desktop, tablet, and mobile viewports. All timestamps must be stored in UTC."
    )
    add_body_text(doc,
        "Key assumptions include that users have stable internet connectivity of at least 2 Mbps, "
        "that users possess valid email addresses for account creation, that LinkedIn profiles submitted "
        "are public or accessible via pasted content, and that GitHub repositories submitted for "
        "project analysis are public. The platform also assumes continued availability of the Google "
        "Gemini API and Supabase services."
    )
    add_page_break(doc)


# ─────────────────────────────────────────────
# CHAPTER 4: TECHNOLOGY STACK
# ─────────────────────────────────────────────

def build_chapter4(doc):
    add_chapter_heading(doc, 4, "TECHNOLOGY STACK")

    add_body_text(doc,
        "The CrackIt platform employs a carefully selected technology stack designed for developer "
        "productivity, runtime performance, AI integration capability, and cloud-native deployment. "
        "Table 4.1 provides a summary, and the following sections describe each component's role "
        "in the system."
    )

    add_table_caption(doc, "4.1", "Technology Stack Summary")
    tech_headers = ["Layer", "Technology", "Version / Notes"]
    tech_rows = [
        ("UI/UX Design", "Figma", "Design prototyping and component specification"),
        ("Frontend Framework", "React", "v18.3.1 - Single-Page Application"),
        ("Frontend Build Tool", "Vite", "v6.3.6 - Fast HMR, ESM-native bundler"),
        ("Styling", "Tailwind CSS", "v4.1.12 - Utility-first CSS framework"),
        ("Component Library", "Radix UI + shadcn/ui", "Accessible, unstyled primitives"),
        ("Charts", "Recharts", "v2.15.2 - Dashboard data visualization"),
        ("Routing", "React Router", "v7.18.4 - Client-side routing"),
        ("Animation", "Motion (Framer Motion)", "v12.23.24 - Micro-animations"),
        ("Backend Framework", "FastAPI", "v0.141.1 - Python 3.11+ ASGI"),
        ("Data Validation", "Pydantic", "v2.13.4 - Schema validation"),
        ("ASGI Server", "Uvicorn", "v0.52.1 - Production ASGI server"),
        ("Database", "PostgreSQL 15", "Managed via Supabase"),
        ("Authentication", "Supabase Auth + JWT", "PyJWT v2.13.0"),
        ("Storage", "Supabase Storage", "S3-compatible object storage"),
        ("AI Model", "Google Gemini API", "gemini-3.8-flash (backend-only)"),
        ("PDF Parsing", "pypdf + python-docx", "Resume text extraction"),
        ("PDF Generation", "ReportLab + fpdf2", "Interview report PDF generation"),
        ("YouTube Transcripts", "youtube-transcript-api", "Subject ingestion pipeline"),
        ("Testing", "pytest", "v8.4.2 - Backend unit and integration tests"),
        ("Frontend Hosting", "Vercel", "Edge CDN, auto-deploy from main branch"),
        ("Backend Hosting", "Render", "Docker container, autoscaling"),
        ("Version Control", "Git & GitHub", "Source control and CI/CD triggers"),
    ]
    add_simple_table(doc, tech_headers, tech_rows)

    add_section_heading(doc, "4.1", "Frontend Technologies")
    add_body_text(doc,
        "React 18 serves as the frontend framework, using the concurrent rendering model for improved "
        "responsiveness. The application is built as a Single-Page Application (SPA) using Vite, which "
        "provides a fast development server with Hot Module Replacement (HMR) and an optimized "
        "ESModule-native production bundle. TypeScript is used throughout the frontend codebase to "
        "provide type safety and improve maintainability."
    )
    add_body_text(doc,
        "Tailwind CSS version 4 provides a utility-first styling approach, enabling rapid, consistent "
        "UI development without custom CSS files. Radix UI primitives and the shadcn/ui component "
        "collection provide accessible, unstyled interactive components including dialogs, dropdowns, "
        "tabs, accordions, and form elements. Recharts provides interactive, responsive chart components "
        "used in the dashboard. Motion (based on Framer Motion) provides micro-animations for enhanced "
        "user experience. React Router v7 manages client-side routing and navigation guards."
    )

    add_section_heading(doc, "4.2", "Backend Technologies")
    add_body_text(doc,
        "FastAPI is the backend framework of choice, selected for its native asynchronous support via "
        "ASGI, automatic OpenAPI/Swagger documentation generation, and tight integration with Pydantic "
        "v2 for request and response validation. All API endpoints are organized into routers by "
        "functional module: authentication, resume, interviews, reports, dashboard, subjects, domains, "
        "AI preparation, LinkedIn, projects, notifications, profile, and settings."
    )
    add_body_text(doc,
        "Pydantic v2 models define the structure of every request body and response payload, providing "
        "automatic parsing, validation, and serialization. JWT-based authentication is implemented "
        "using PyJWT, with token verification applied as a FastAPI dependency to protected endpoints. "
        "The supabase-py client library provides the interface between the FastAPI service and the "
        "Supabase PostgreSQL database and Storage service."
    )

    add_section_heading(doc, "4.3", "Database and Storage")
    add_body_text(doc,
        "PostgreSQL 15, managed through Supabase, serves as the primary relational database. The "
        "schema comprises 24 tables covering user management, resume analysis, LinkedIn analysis, "
        "project analysis, subject preparation, domain preparation, interview sessions, interview "
        "results, roadmaps, career goals, performance metrics, AI logs, and notifications. Row-Level "
        "Security (RLS) policies are applied to every user-owned table, ensuring that each authenticated "
        "user can access only their own data, with policy enforcement occurring at the database layer."
    )
    add_body_text(doc,
        "Database triggers automatically update the updated_at timestamp column on every table whenever "
        "a row is modified. A dedicated trigger on the auth.users table inserts a corresponding row "
        "into the public.users table when a new Supabase Auth user is created, ensuring profile "
        "synchronization. Supabase Storage provides S3-compatible object storage for resume files and "
        "generated PDF reports, organized into named buckets with appropriate access policies."
    )

    add_section_heading(doc, "4.4", "Artificial Intelligence Layer")
    add_body_text(doc,
        "The Google Gemini API provides all AI capabilities within the platform. The backend "
        "communicates with Gemini exclusively from the FastAPI service; the frontend has no direct "
        "access to the AI API, ensuring API key security. The gemini_service.py module implements a "
        "centralized interface for all AI operations, including structured JSON output through Gemini's "
        "response schema feature validated against Pydantic models."
    )
    add_body_text(doc,
        "Specific AI operations include: resume analysis (ATS scoring, skill extraction, gap analysis, "
        "improvement suggestions), LinkedIn profile scoring, project quality evaluation, interview "
        "question generation, per-answer evaluation with a four-dimension rubric, post-interview report "
        "generation, domain roadmap generation, subject topic explanation, and AI-driven preparation "
        "question generation. The subject ingestion pipeline uses Gemini to parse NPTEL video "
        "transcripts and PDF materials into structured topics and questions stored in the database."
    )

    add_section_heading(doc, "4.5", "Development and Deployment Tools")
    add_body_text(doc,
        "Development is conducted in Visual Studio Code. Git and GitHub serve as the version control "
        "system with branch-based development. Postman is used for API testing during development. "
        "pytest provides the backend testing framework, with test modules covering the interview "
        "lifecycle, resume analysis, domain exploration, subject ingestion, Gemini schema validation, "
        "and ATS service logic."
    )
    add_body_text(doc,
        "The production deployment targets Vercel for the frontend (auto-deploy on push to main, "
        "global CDN, HTTPS enforced) and Render for the backend (Docker container, autoscaling). "
        "Supabase provides cloud-managed PostgreSQL with daily backups, point-in-time recovery, and "
        "multi-availability-zone redundancy."
    )
    add_page_break(doc)


# ─────────────────────────────────────────────
# CHAPTER 5: SYSTEM DESIGN
# ─────────────────────────────────────────────

def build_chapter5(doc):
    add_chapter_heading(doc, 5, "SYSTEM DESIGN")

    add_section_heading(doc, "5.1", "System Architecture")
    add_body_text(doc,
        "CrackIt follows a four-tier architecture: a Presentation Tier (React SPA), an Application "
        "Tier (FastAPI backend), a Data Tier (Supabase PostgreSQL and Storage), and an AI Tier "
        "(Google Gemini API). This separation of concerns enables independent scaling, clear security "
        "boundaries, and maintainable code organization."
    )

    add_body_text(doc,
        "The architecture diagram in Fig. 5.1 illustrates the principal communication flows. The "
        "browser loads the React SPA from Vercel's edge CDN over HTTPS. The SPA communicates with "
        "the FastAPI backend via authenticated REST/JSON requests. The backend interacts with "
        "Supabase Auth for JWT validation, with the PostgreSQL database for data persistence, with "
        "Supabase Storage for file operations, and with the Google Gemini API for AI generation. "
        "All backend-to-external service communication occurs over HTTPS."
    )

    # Architecture diagram (text-based)
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(
        "┌──────────────────────────────────────────────────────┐\n"
        "│                  BROWSER (User)                       │\n"
        "│            React 18 + Vite SPA (Vercel)              │\n"
        "└─────────────────────┬────────────────────────────────┘\n"
        "                      │  HTTPS / REST / JSON\n"
        "                      ▼\n"
        "┌──────────────────────────────────────────────────────┐\n"
        "│         FastAPI Backend (Render - Docker)            │\n"
        "│  Auth │ Resume │ Interview │ LinkedIn │ Projects │    │\n"
        "│  Subjects │ Domains │ Dashboard │ Reports │ Roadmap  │\n"
        "└────────┬──────────────────┬────────────────┬─────────┘\n"
        "         │                  │                │\n"
        "         ▼                  ▼                ▼\n"
        "┌──────────────┐  ┌────────────────┐  ┌──────────────┐\n"
        "│ Supabase     │  │ Supabase       │  │ Google       │\n"
        "│ PostgreSQL 15│  │ Auth + Storage │  │ Gemini API   │\n"
        "└──────────────┘  └────────────────┘  └──────────────┘"
    )
    run.font.name = "Courier New"
    run.font.size = Pt(9)
    add_figure_caption(doc, "5.1", "CrackIt System Architecture Diagram")

    add_section_heading(doc, "5.2", "Module Overview")
    add_body_text(doc,
        "Table 5.1 describes the ten functional modules of the system, their principal actors, and "
        "their dependence on the AI tier."
    )

    add_table_caption(doc, "5.1", "System Modules Overview")
    mod_headers = ["Module", "Primary Actor", "AI Dependency", "Key Outputs"]
    mod_rows = [
        ("User Management", "Guest / Registered User", "None", "JWT token, user profile"),
        ("Resume Analyzer", "Authenticated User", "Gemini - structured analysis", "ATS score, skill list, PDF report"),
        ("LinkedIn Analyzer", "Authenticated User", "Gemini - profile scoring", "Section scores, keyword suggestions"),
        ("Project Analyzer", "Authenticated User", "Gemini + GitHub API", "Technology detection, quality rating"),
        ("Subject Preparation", "Authenticated User", "Gemini - explanations", "Topic content, quiz scores, progress"),
        ("Domain Preparation", "Authenticated User", "Gemini - roadmap", "Domain roadmap, question bank"),
        ("AI Mock Interview", "Authenticated User", "Gemini - question generation", "Interview session, Q&A transcript"),
        ("AI Evaluation & Feedback", "Authenticated User", "Gemini - evaluation", "Multi-score report, PDF"),
        ("Personalized Roadmap", "Authenticated User", "Gemini - plan generation", "Weekly roadmap, milestones"),
        ("Dashboard & Analytics", "Authenticated User", "None (aggregation)", "KPI cards, charts, notifications"),
    ]
    add_simple_table(doc, mod_headers, mod_rows)

    add_section_heading(doc, "5.3", "Use Case Diagram")
    add_body_text(doc,
        "The use case diagram (Fig. 5.2) depicts the relationships between actors and the principal "
        "use cases of the system. The Guest actor has access to Registration (UC-01) and Login (UC-02). "
        "The Registered User has access to all feature use cases (UC-03 through UC-11). The "
        "Administrator has access to UC-12 (Administer Users) in addition to the standard user cases. "
        "The System actor represents automated backend processes."
    )

    # Use case text diagram
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(
        "                    ┌─────────────────────────────────────────┐\n"
        "                    │          CrackIt System                  │\n"
        "                    │                                           │\n"
        " [Guest] ─────────►│  UC-01: Register Account                 │\n"
        "                    │  UC-02: Login                             │\n"
        "                    │                                           │\n"
        " [Registered User]─►│  UC-03: Analyze Resume                   │\n"
        "                    │  UC-04: Analyze LinkedIn Profile          │\n"
        "                    │  UC-05: Analyze Project                   │\n"
        "                    │  UC-06: Subject Preparation               │\n"
        "                    │  UC-07: Domain Preparation                │\n"
        "                    │  UC-08: Conduct Mock Interview            │\n"
        "                    │  UC-09: View Evaluation Report            │\n"
        "                    │  UC-10: Generate Roadmap                  │\n"
        "                    │  UC-11: View Dashboard                    │\n"
        "                    │                                           │\n"
        " [Administrator]──►│  UC-12: Administer Users                  │\n"
        "                    │                                           │\n"
        " [Gemini API] ─────►│  AI Generation (all AI modules)          │\n"
        "                    └─────────────────────────────────────────┘"
    )
    r.font.name = "Courier New"
    r.font.size = Pt(9)
    add_figure_caption(doc, "5.2", "CrackIt Use Case Diagram")

    add_section_heading(doc, "5.4", "Data Flow Diagrams")

    add_subsection_heading(doc, "5.4.1", "Level-0 Data Flow Diagram")
    add_body_text(doc,
        "The Level-0 DFD (Fig. 5.3) represents the system as a single process receiving inputs from "
        "the User (credentials, documents, text inputs, configuration) and the AI Service (structured "
        "analysis results), and producing outputs to the User (reports, dashboards, recommendations) "
        "and the Database (persisted records)."
    )

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(
        "  [User] ──(credentials, files, inputs)──► [CrackIt System] ──(analysis, reports)──► [User]\n"
        "                                                │       ▲\n"
        "                                                │       │\n"
        "                              (persist data)    ▼       │ (retrieve data)\n"
        "                                           [Database]\n"
        "                                                │\n"
        "                                    ◄──────────►\n"
        "                                    [Gemini AI API]"
    )
    r.font.name = "Courier New"
    r.font.size = Pt(10)
    add_figure_caption(doc, "5.3", "Level-0 Data Flow Diagram")

    add_subsection_heading(doc, "5.4.2", "Level-1 Data Flow Diagram - Resume Analysis Module")
    add_body_text(doc,
        "The Level-1 DFD for the Resume Analyzer (Fig. 5.4) decomposes the resume analysis process "
        "into four sub-processes: File Upload and Validation, Text Extraction, AI Analysis, and "
        "Report Generation. The user submits a PDF or DOCX file; the system validates its format and "
        "size, extracts text using pypdf or python-docx, sends a structured prompt to the Gemini API, "
        "receives a validated JSON analysis, persists the result in the database, and returns the "
        "analysis to the frontend for rendering."
    )

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(
        "[User]\n"
        "  │ (PDF/DOCX file, target role)\n"
        "  ▼\n"
        "[P1: File Upload & Validation] ──rejected──► [User: Error]\n"
        "  │ (valid file)\n"
        "  ▼\n"
        "[Supabase Storage] ◄── (stored file URL)\n"
        "  │\n"
        "  ▼\n"
        "[P2: Text Extraction (pypdf / python-docx)]\n"
        "  │ (raw text)\n"
        "  ▼\n"
        "[P3: AI Analysis (Gemini API)] ──► [Gemini API]\n"
        "  │ (structured JSON: ATS score, skills, gaps, suggestions)\n"
        "  ▼\n"
        "[P4: Persist & Report Generation]\n"
        "  │ (analysis record + PDF)\n"
        "  ├──► [Database: resume_analysis table]\n"
        "  └──► [User: Analysis Dashboard + Download]"
    )
    r.font.name = "Courier New"
    r.font.size = Pt(9)
    add_figure_caption(doc, "5.4", "Level-1 DFD - Resume Analysis Module")

    add_section_heading(doc, "5.5", "Entity-Relationship Diagram")
    add_body_text(doc,
        "The Entity-Relationship diagram (Fig. 5.5) illustrates the principal relationships between "
        "database entities. The users entity is the central anchor, referenced by all user-owned "
        "tables. Key relationships are described below."
    )

    bullets = [
        "users (1) → (N) resume_analysis: Each user may upload multiple resumes over time.",
        "resume_analysis (1) → (N) resume_skills: Each analysis records multiple extracted skills.",
        "users (1) → (N) linkedin_analysis: Each user may analyze multiple LinkedIn profiles.",
        "users (1) → (N) projects: Each user may register multiple projects.",
        "projects (1) → (1) project_analysis: Each project has at most one AI analysis record.",
        "users (1) → (N) interview_sessions: Each user may conduct multiple mock interviews.",
        "interview_sessions (1) → (N) interview_questions: Each session has multiple AI-generated questions.",
        "interview_questions (1) → (1) interview_answers: Each question receives one answer per session.",
        "interview_sessions (1) → (1) interview_reports: Each completed session generates one report.",
        "users (1) → (N) roadmaps: Each user may have multiple roadmaps (one active at a time).",
        "roadmaps (1) → (N) roadmap_milestones: Each roadmap has multiple milestones.",
        "subjects (1) → (N) topics: Each subject contains multiple topics.",
        "topics (1) → (N) questions: Each topic contains multiple practice questions.",
        "users (1) → (N) user_subject_progress: Tracks per-subject progress per user.",
        "users (1) → (N) notifications: Each user receives multiple notifications.",
    ]
    for b in bullets:
        add_bullet(doc, b)

    add_figure_caption(doc, "5.5", "Entity-Relationship Diagram - Principal Relationships")

    add_section_heading(doc, "5.6", "Sequence Diagrams")

    add_subsection_heading(doc, "5.6.1", "Mock Interview Session Sequence")
    add_body_text(doc,
        "Fig. 5.6 presents the sequence diagram for the complete mock interview workflow: session "
        "creation, iterative question-answer turns, session termination, and evaluation report "
        "generation."
    )

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(
        "User         Frontend         FastAPI          Gemini API        Database\n"
        " │                │                │                 │                │\n"
        " │ Configure       │                │                 │                │\n"
        " │──────────────►│                │                 │                │\n"
        " │                │ POST /interview │                 │                │\n"
        " │                │     /start     │                 │                │\n"
        " │                │───────────────►│                 │                │\n"
        " │                │                │ generate_questions               │\n"
        " │                │                │────────────────►│                │\n"
        " │                │                │◄── questions ───│                │\n"
        " │                │                │── insert session + questions ───►│\n"
        " │◄── Question 1 ─│◄── Q1 payload ─│                 │                │\n"
        " │ Submit Answer   │                │                 │                │\n"
        " │───────────────►│ POST /interview │                 │                │\n"
        " │                │   /{id}/answer  │                 │                │\n"
        " │                │───────────────►│  evaluate_answer│                │\n"
        " │                │                │────────────────►│                │\n"
        " │                │                │◄─ evaluation ───│                │\n"
        " │                │                │──── persist answer ─────────────►│\n"
        " │◄── Feedback ───│◄── payload ────│                 │                │\n"
        " │  (repeat for each question)                        │                │\n"
        " │ End Interview   │                │                 │                │\n"
        " │───────────────►│ POST /interview │                 │                │\n"
        " │                │    /{id}/end    │                 │                │\n"
        " │                │───────────────►│                 │                │\n"
        " │                │                │─── generate_report ─────────────►│\n"
        " │                │                │──── update session + report ─────►│\n"
        " │◄── Report ─────│◄── report ─────│                 │                │"
    )
    r.font.name = "Courier New"
    r.font.size = Pt(8)
    add_figure_caption(doc, "5.6", "Sequence Diagram - Mock Interview Session")

    add_subsection_heading(doc, "5.6.2", "Resume Analysis Sequence")
    add_body_text(doc,
        "The resume analysis sequence (Fig. 5.7) illustrates the file upload, Supabase Storage "
        "interaction, text extraction, Gemini analysis, and report generation steps."
    )

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run(
        "User         Frontend         FastAPI       Supabase      Gemini\n"
        " │                │                │            │              │\n"
        " │ Upload file    │                │            │              │\n"
        " │───────────────►│ POST /resume   │            │              │\n"
        " │                │───────────────►│            │              │\n"
        " │                │                │──upload───►│              │\n"
        " │                │                │◄── URL ────│              │\n"
        " │                │                │ extract_text              │\n"
        " │                │                │──── analyze_prompt ──────►│\n"
        " │                │                │◄─── JSON analysis ────────│\n"
        " │                │                │──persist──►│              │\n"
        " │◄── Analysis ───│◄── payload ────│            │              │"
    )
    r.font.name = "Courier New"
    r.font.size = Pt(9)
    add_figure_caption(doc, "5.7", "Sequence Diagram - Resume Analysis")

    add_section_heading(doc, "5.7", "Database Design")

    add_subsection_heading(doc, "5.7.1", "Key Tables and Schema Design")
    add_body_text(doc,
        "The database schema is defined in database/schema.sql and comprises 24 tables in the "
        "public schema. Table 5.2 presents the principal tables with their purpose and key columns."
    )

    add_table_caption(doc, "5.2", "Principal Database Tables")
    db_headers = ["Table Name", "Purpose", "Key Columns"]
    db_rows = [
        ("users", "User accounts and profiles", "id (UUID PK), email (UNIQUE), full_name, experience_level, streak_count"),
        ("user_settings", "Per-user application settings", "user_id (FK), theme, email_notifications, push_notifications"),
        ("resume_analysis", "AI resume analysis results", "id, user_id (FK), resume_file_url, ats_score, ai_feedback"),
        ("resume_skills", "Skills extracted from resumes", "resume_id (FK), skill_id (FK), confidence_score"),
        ("skills", "Canonical skill reference", "id, skill_name (UNIQUE)"),
        ("linkedin_analysis", "LinkedIn profile analysis", "id, user_id (FK), linkedin_url, analysis_score, ai_suggestions"),
        ("projects", "User project registry", "id, user_id (FK), project_title, github_url, live_url"),
        ("project_analysis", "AI project evaluation", "project_id (FK, UNIQUE), ai_score, strengths, weaknesses"),
        ("subjects", "Subject catalogue", "id, subject_name (UNIQUE), difficulty, tags"),
        ("topics", "Topics within subjects", "id, subject_id (FK), topic_name"),
        ("questions", "Practice questions", "id, topic_id (FK), question, answer, difficulty"),
        ("user_question_progress", "Per-question user progress", "user_id (FK), question_id (FK), completed, score"),
        ("domains", "Professional domain registry", "id, domain_name (UNIQUE)"),
        ("domain_questions", "Domain-specific questions", "id, topic_id (FK), question, answer, difficulty"),
        ("interview_sessions", "Mock interview sessions", "id, user_id (FK), interview_type, target_role, difficulty, status"),
        ("interview_questions", "AI-generated interview questions", "id, session_id (FK), question_text, sequence_no"),
        ("interview_answers", "User answers with AI feedback", "id, question_id (FK), answer_text, ai_score, ai_feedback"),
        ("interview_reports", "Post-interview evaluation reports", "id, session_id (FK, UNIQUE), overall_score, strengths, pdf_url"),
        ("roadmaps", "Personalized learning roadmaps", "id, user_id (FK), roadmap_title"),
        ("roadmap_milestones", "Roadmap milestone items", "id, roadmap_id (FK), title, status, due_date, progress_percentage"),
        ("career_goals", "User career goal configuration", "id, user_id (FK), target_role, interview_readiness_percentage"),
        ("performance_metrics", "Aggregated performance scores", "id, user_id (FK), communication_score, technical_score, confidence_score"),
        ("notifications", "In-app notifications", "id, user_id (FK), notification_type, title, message, is_read"),
        ("ai_logs", "AI request and response logging", "id, user_id (FK), feature_name, model_name, tokens_used"),
    ]
    add_simple_table(doc, db_headers, db_rows)

    add_subsection_heading(doc, "5.7.2", "Row-Level Security Design")
    add_body_text(doc,
        "Every user-owned table in the database has Row-Level Security (RLS) enabled, with policies "
        "that restrict access to rows where user_id = auth.uid(). This ensures that even if an "
        "attacker obtains a valid JWT and bypasses application-layer checks, the database itself "
        "will not return rows belonging to other users. Shared reference tables such as subjects, "
        "topics, questions, skills, and technologies have read-only RLS policies allowing any "
        "authenticated user to access them."
    )

    add_subsection_heading(doc, "5.7.3", "Database Automation")
    add_body_text(doc,
        "The database implements two automated trigger functions. The handle_new_user trigger fires "
        "AFTER INSERT on auth.users and automatically creates a corresponding row in public.users "
        "with the full_name and email from the Supabase Auth metadata, eliminating the need for the "
        "application to perform a separate profile creation step after registration. The "
        "update_updated_at_column trigger is dynamically applied to every table containing an "
        "updated_at column, automatically setting this field to the current UTC timestamp on every "
        "UPDATE operation."
    )
    add_page_break(doc)


# ─────────────────────────────────────────────
# CHAPTER 6: TESTING
# ─────────────────────────────────────────────

def build_chapter6(doc):
    add_chapter_heading(doc, 6, "TESTING")

    add_section_heading(doc, "6.1", "Testing Strategy")
    add_body_text(doc,
        "The testing strategy for CrackIt follows a multi-level approach as specified in Chapter 13 "
        "of the SRS. The strategy encompasses unit testing, integration testing, system testing, "
        "performance testing, security testing, usability testing, and compatibility testing."
    )

    add_table_caption(doc, "6.1", "Testing Levels and Tools")
    test_level_headers = ["Testing Level", "Description", "Tools"]
    test_level_rows = [
        ("Unit Testing", "Test individual functions and components in isolation", "pytest (backend), Jest (frontend)"),
        ("Integration Testing", "Test interactions between API, database, and AI service", "pytest with monkeypatch fixtures"),
        ("System Testing", "End-to-end workflow validation", "Playwright (proposed)"),
        ("Performance Testing", "Load and stress testing under concurrent users", "Locust / k6 (proposed)"),
        ("Security Testing", "OWASP vulnerability scanning", "OWASP ZAP, manual review"),
        ("Usability Testing", "UI/UX evaluation", "Moderated sessions, SUS survey"),
        ("Compatibility Testing", "Cross-browser and device testing", "Chrome, Firefox, Edge, Safari"),
    ]
    add_simple_table(doc, test_level_headers, test_level_rows)

    add_body_text(doc,
        "Backend unit and integration tests are implemented using pytest v8.4.2. Test modules are "
        "located in backend/tests/ and use monkeypatching to mock external dependencies (Supabase, "
        "Gemini API) with in-memory fake implementations, enabling deterministic test execution "
        "without network calls."
    )

    add_section_heading(doc, "6.2", "Test Cases")
    add_body_text(doc,
        "Table 6.2 presents the test cases executed as part of the backend test suite, along with "
        "the SRS-defined representative test cases for the complete system."
    )

    add_table_caption(doc, "6.2", "Test Cases")
    tc_headers = ["TC ID", "Module", "Test Scenario", "Expected Result", "Status"]
    tc_rows = [
        # Implemented tests
        ("TC-IL-01", "Interview Lifecycle", "User cannot submit answer to another user's session", "HTTP 404 returned; no answer persisted", "Pass"),
        ("TC-IL-02", "Interview Lifecycle", "User cannot end another user's session", "HTTP 404 returned", "Pass"),
        ("TC-IL-03", "Interview Lifecycle", "Duplicate answer submission returns conflict", "HTTP 409 returned; existing answer unchanged", "Pass"),
        ("TC-IL-04", "Interview Lifecycle", "Answer submission after session completion rejected", "HTTP 409 returned", "Pass"),
        ("TC-IL-05", "Interview Lifecycle", "Failed AI evaluation does not persist answer", "HTTP 502 returned; interview_answers unchanged", "Pass"),
        ("TC-IL-06", "Interview Lifecycle", "Valid evaluation result stored with correct rubric", "ai_score=80, rubric stored correctly", "Pass"),
        ("TC-IL-07", "Interview Lifecycle", "Report generation rejected for in-progress session", "HTTP 409 returned", "Pass"),
        # SRS-defined test cases
        ("TC-UM-01", "User Management", "Successful registration with valid data", "HTTP 201; verification email dispatched", "Pending"),
        ("TC-UM-02", "User Management", "Registration with duplicate email", "HTTP 409 Conflict", "Pending"),
        ("TC-UM-03", "User Management", "Weak password rejected at client", "Client validation error displayed", "Pending"),
        ("TC-RA-01", "Resume Analyzer", "Valid PDF upload (2-page resume)", "Analysis returned within 30 seconds", "Pending"),
        ("TC-RA-02", "Resume Analyzer", "File exceeding 5 MB rejected", "HTTP 413 with rejection message", "Pending"),
        ("TC-LA-01", "LinkedIn Analyzer", "Valid LinkedIn URL submission", "Analysis report returned", "Pending"),
        ("TC-LA-02", "LinkedIn Analyzer", "Invalid URL (non-LinkedIn domain)", "HTTP 400 Bad Request", "Pending"),
        ("TC-PA-01", "Project Analyzer", "Valid public GitHub repository submission", "Languages detected and returned", "Pending"),
        ("TC-MI-01", "Mock Interview", "Configure and start interview session", "First question displayed", "Pending"),
        ("TC-MI-02", "Mock Interview", "End interview via End button", "Session status marked 'completed'", "Pending"),
        ("TC-EV-01", "AI Evaluation", "Evaluate completed interview session", "Scores and PDF report generated", "Pending"),
        ("TC-RM-01", "Roadmap", "Complete assessment and generate roadmap", "Weekly plan displayed", "Pending"),
        ("TC-DB-01", "Dashboard", "Login and open dashboard", "Charts and KPI cards rendered", "Pending"),
        ("TC-SEC-01", "Security", "SQL injection attempt in login field", "Input rejected safely; no DB error", "Pending"),
        ("TC-SEC-02", "Security", "Exceed 100 requests per minute", "HTTP 429 Too Many Requests", "Pending"),
    ]
    add_simple_table(doc, tc_headers, tc_rows)

    add_section_heading(doc, "6.3", "Testing Results and Coverage")
    add_body_text(doc,
        "The implemented backend test suite in backend/tests/ comprises eight test modules covering "
        "the following areas: interview lifecycle (test_interview_lifecycle.py - 7 tests, all passing), "
        "resume analysis (test_resume_analysis.py), ATS service (atsService.test.js), domain "
        "exploration (test_domain_explore.py), codebase parser (test_codebase_parser.py), subject "
        "ingestion (test_subject_ingestion.py), Gemini schema validation (test_gemini_schema.py), "
        "and analyzer modules (test_analyzer_modules.py)."
    )
    add_body_text(doc,
        "All seven interview lifecycle tests pass successfully, validating critical security and data "
        "integrity properties: ownership enforcement preventing cross-user data access, duplicate "
        "answer prevention, state machine correctness (answers rejected after session completion), "
        "AI evaluation failure handling (no partial persistence), and correct storage of rubric "
        "scores. The remaining test modules provide additional coverage for domain and subject "
        "content generation and resume parsing functionality."
    )
    add_body_text(doc,
        "System-level tests for the user interface, end-to-end interview flow, performance under "
        "load, and security scans are classified as pending, to be executed in the subsequent "
        "testing phase prior to production deployment. The SRS-defined acceptance criteria for "
        "each module will be validated during this phase."
    )
    add_page_break(doc)


# ─────────────────────────────────────────────
# CHAPTER 7: RESULTS
# ─────────────────────────────────────────────

def build_chapter7(doc):
    add_chapter_heading(doc, 7, "RESULTS")

    add_section_heading(doc, "7.1", "Module-Wise Outcomes")
    add_body_text(doc,
        "This chapter presents the outcomes of the CrackIt platform in relation to the complete "
        "SRS-defined system, describing the intended behavior and expected outputs of each module, "
        "and identifying the evidence available from the current implementation."
    )

    add_subsection_heading(doc, "7.1.1", "User Management Module")
    add_body_text(doc,
        "The user management module is fully implemented in the backend (app/api/auth.py, "
        "app/services/auth_service.py) and frontend (LoginPage.tsx, SignupPage.tsx, AuthContext.tsx). "
        "The registration flow calls POST /auth/register, which delegates account creation to "
        "Supabase Auth and automatically creates the corresponding users row via the "
        "handle_new_user database trigger. JWT-based authentication is implemented with token "
        "validation applied as a FastAPI dependency to all protected routes. The authentication "
        "context (AuthContext.tsx) manages the user session state on the frontend."
    )

    add_subsection_heading(doc, "7.1.2", "Resume Analyzer Module")
    add_body_text(doc,
        "The resume analysis module is implemented in app/api/resume.py and "
        "app/services/resume_service.py. The service accepts PDF and DOCX uploads, validates file "
        "type and size (5 MB maximum), stores the file in Supabase Storage, extracts text using "
        "pypdf and python-docx, constructs a structured analysis prompt, and calls the Gemini API "
        "with a response schema validated against a Pydantic model. The returned analysis includes "
        "an overall score, ATS compatibility score, readability score, keyword match score, "
        "section-level feedback (contact info, summary, work experience, education, skills, "
        "projects), detected skills with category and confidence, found and missing keywords, and "
        "a prioritized action plan. The analysis is persisted in resume_analysis and resume_skills "
        "tables and returned to the frontend. PDF report generation is implemented via ReportLab "
        "and fpdf2."
    )

    add_subsection_heading(doc, "7.1.3", "LinkedIn Profile Analyzer Module")
    add_body_text(doc,
        "The LinkedIn analysis module (app/api/linkedin.py, app/services/gemini_service.py) accepts "
        "a LinkedIn profile URL or pasted profile content. The Gemini analysis returns a "
        "LinkedInAnalysisAI structured response containing section-level scores (headline, about, "
        "experience, skills, education), summary, strengths, weaknesses, missing sections, keyword "
        "suggestions, and improvement suggestions. Results are persisted in the linkedin_analysis "
        "table and returned with a profile strength score from 0 to 100."
    )

    add_subsection_heading(doc, "7.1.4", "Project Analyzer Module")
    add_body_text(doc,
        "The project analysis module (app/api/projects.py, app/services/gemini_service.py) accepts "
        "a project title, description, and optional GitHub repository URL. The backend fetches "
        "repository metadata via the GitHub REST API when a URL is provided, including language "
        "breakdown, README content, and repository statistics. Gemini evaluates the project "
        "description and metadata using the ProjectAnalysisAI schema, returning overall score, "
        "technical quality, complexity score, resume value, strengths, weaknesses, missing features, "
        "suggested interview questions, improvements, and detected technologies."
    )

    add_subsection_heading(doc, "7.1.5", "Subject-Wise Preparation Module")
    add_body_text(doc,
        "The subject preparation module (app/api/subjects.py, app/services/gemini_service.py) "
        "provides structured academic content across seven subjects: DSA, DBMS, OS, CN, OOP, SE, "
        "and Web Development. Topics and questions are populated via the NPTEL ingestion pipeline "
        "(app/services/subject_ingestion/) which processes YouTube video transcripts and PDF "
        "materials through Gemini to generate structured preparation records. User progress is "
        "tracked per question in user_question_progress and aggregated at the subject level in "
        "user_subject_progress."
    )

    add_subsection_heading(doc, "7.1.6", "AI Mock Interview Module")
    add_body_text(doc,
        "The mock interview module is implemented in app/api/interviews.py and "
        "app/services/interview_service.py. The start_ai_session function creates an interview "
        "session, calls Gemini to generate the complete question set, and persists questions in "
        "interview_questions with sequence numbers. The evaluate_session_answer function validates "
        "session ownership, checks for duplicate answers, evaluates the answer via Gemini using the "
        "AnswerEvaluationAI schema (four-dimension rubric: technical correctness, relevance, "
        "completeness, clarity/structure), and persists the answer with AI feedback. The end_session "
        "function marks the session as completed and triggers report generation."
    )

    add_subsection_heading(doc, "7.1.7", "AI Evaluation and Feedback Module")
    add_body_text(doc,
        "The evaluation module (app/services/report_service.py) retrieves the complete session "
        "transcript, submits it to Gemini using the InterviewReportAI schema, and generates a "
        "comprehensive report containing overall score, technical score, communication score, "
        "strengths (list), weaknesses (list), missed concepts, recommended topics, summary, and "
        "next steps. A PDF report is generated using ReportLab or fpdf2 and stored in Supabase "
        "Storage, with the download URL persisted in the interview_reports table."
    )

    add_subsection_heading(doc, "7.1.8", "Dashboard Module")
    add_body_text(doc,
        "The dashboard module (app/api/dashboard.py, app/services/dashboard_service.py) "
        "aggregates KPIs from multiple tables: streak count from users, interview session "
        "statistics from interview_sessions and interview_reports, resume analysis history from "
        "resume_analysis, subject and domain progress from user_subject_progress and "
        "user_domain_progress, and recent notifications from notifications. The frontend renders "
        "line charts (weekly hours), radar charts (skill performance), bar charts (quiz scores), "
        "and KPI cards using Recharts components."
    )

    add_section_heading(doc, "7.2", "Application Interfaces")
    add_body_text(doc,
        "The frontend of CrackIt is implemented as a React 18 Single-Page Application built with "
        "Vite and styled using Tailwind CSS v4. The application shell is defined in App.tsx "
        "(405,830 bytes), which contains the routing configuration, authentication guards, and "
        "all major page components. The application uses a dark-mode-capable design system with "
        "a consistent color palette, typography (Inter and system fonts), spacing, and component "
        "library."
    )
    add_body_text(doc,
        "Authentication screens (LoginPage.tsx, SignupPage.tsx) provide form validation with "
        "inline error feedback and loading states. The authenticated application presents a "
        "navigation sidebar with links to all major modules. Radix UI components provide "
        "accessible dialogs, dropdowns, tabs, and form elements. Motion animations are applied "
        "to page transitions and interactive elements for a polished user experience."
    )
    add_body_text(doc,
        "The complete list of implemented screens, as defined in SRS Appendix E, includes the "
        "Landing Page, Login, Registration, Forgot Password, Dashboard, Resume Analyzer, LinkedIn "
        "Analyzer, Project Analyzer, Subject Preparation, Domain Preparation, Mock Interview "
        "configuration and chat interface, Evaluation Report, Roadmap, Profile, Settings, "
        "and Notifications."
    )
    add_page_break(doc)


# ─────────────────────────────────────────────
# CHAPTER 8: CHALLENGES FACED
# ─────────────────────────────────────────────

def build_chapter8(doc):
    add_chapter_heading(doc, 8, "CHALLENGES FACED")

    add_body_text(doc,
        "The development of CrackIt involved several technical and engineering challenges. This "
        "chapter documents the genuine challenges encountered during implementation, the approaches "
        "taken to address them, and the outcomes."
    )

    add_subsection_heading(doc, "8.1", "Gemini API Response Schema Enforcement")
    add_body_text(doc,
        "One of the primary technical challenges was ensuring that AI responses from the Gemini API "
        "consistently conformed to the expected structured JSON format required by the application. "
        "LLM responses are inherently probabilistic, and early implementations occasionally returned "
        "malformed JSON or omitted required fields, causing runtime exceptions in the backend."
    )
    add_body_text(doc,
        "The solution adopted was to leverage Gemini's response schema feature in combination with "
        "Pydantic v2 model validation. The gemini_service.py module implements a "
        "_gemini_response_schema function that converts Pydantic JSON schemas to the format expected "
        "by Gemini's structured output feature. This approach, combined with retry logic and fallback "
        "handling, significantly improved response consistency. The test_gemini_schema.py test module "
        "validates that the schema conversion produces correct output."
    )

    add_subsection_heading(doc, "8.2", "Interview Session State Management")
    add_body_text(doc,
        "Managing the state of an interview session across multiple HTTP requests presented a "
        "challenge: the backend needed to enforce business rules such as preventing duplicate "
        "answers, rejecting answers after session completion, enforcing ownership (preventing "
        "users from accessing other users' sessions), and ensuring that invalid AI evaluations "
        "did not persist partial data."
    )
    add_body_text(doc,
        "These state management requirements were addressed through explicit status checks at the "
        "beginning of each state-transition function in interview_service.py, combined with "
        "database-level constraints (unique indexes on session-question pairs) and atomicity via "
        "the supabase-py client. The test_interview_lifecycle.py test module, comprising seven "
        "passing tests, validates all these state machine properties using an in-memory fake "
        "Supabase client (monkeypatching)."
    )

    add_subsection_heading(doc, "8.3", "Subject Content Ingestion Pipeline")
    add_body_text(doc,
        "Building a reliable pipeline for ingesting NPTEL subject materials from YouTube playlists "
        "and PDF files presented challenges related to transcript availability, PDF format "
        "variability, and Gemini prompt engineering for structured academic content generation."
    )
    add_body_text(doc,
        "The subject_ingestion service (app/services/subject_ingestion/) addresses these challenges "
        "by using youtube-transcript-api and yt-dlp for transcript fetching, pdfplumber and pypdf "
        "for PDF text extraction, and a carefully engineered Gemini prompt that generates validated "
        "topic and question records. The pipeline uses stable source-scoped IDs to support idempotent "
        "re-ingestion (re-running a source updates its questions rather than creating duplicates). "
        "Videos without available transcripts are skipped gracefully with a logged warning."
    )

    add_subsection_heading(doc, "8.4", "Row-Level Security and Backend Integration")
    add_body_text(doc,
        "Implementing Row-Level Security in Supabase while maintaining a functional backend service "
        "that uses the service-role key for administrative operations (such as the subject ingestion "
        "pipeline) required careful key management. The anon key is used for user-scoped operations "
        "where RLS should be enforced, while the service-role key, which bypasses RLS, is used only "
        "for backend administrative tasks and is never exposed to the frontend."
    )
    add_body_text(doc,
        "The database schema includes comprehensive RLS policies for all 24 user-owned tables, "
        "with the rls.sql file providing the complete policy definitions. The migration files in "
        "database/migrations/ add additional database-level constraints including duplicate-answer "
        "protection, question sequence protection, score validation, and interview query indexes."
    )

    add_subsection_heading(doc, "8.5", "Frontend Scale and Component Architecture")
    add_body_text(doc,
        "The frontend codebase is extensive, with the main App.tsx file containing approximately "
        "405,830 bytes of TypeScript and JSX. Managing this scale while maintaining component "
        "reusability, consistent theming, and responsive design across all screen sizes required "
        "a systematic approach to the design system. The use of shadcn/ui components built on "
        "Radix UI primitives and Tailwind CSS utility classes provided a consistent foundation, "
        "while the Figma design system (referenced in frontend/src/app/components/figma/) "
        "established the visual specification."
    )
    add_page_break(doc)


# ─────────────────────────────────────────────
# CHAPTER 9: CONCLUSION AND FUTURE SCOPE
# ─────────────────────────────────────────────

def build_chapter9(doc):
    add_chapter_heading(doc, 9, "CONCLUSION AND FUTURE SCOPE")

    add_section_heading(doc, "9.1", "Conclusion")
    add_body_text(doc,
        "CrackIt - AI-Based Interview Preparation Platform - represents a comprehensive, "
        "full-stack solution to the fragmented and feedback-poor landscape of existing interview "
        "preparation tools. The platform is designed around ten integrated functional modules "
        "that collectively address every major dimension of interview readiness: document quality "
        "(resume and LinkedIn), project quality, technical and behavioral knowledge, practical "
        "interview experience through AI mock sessions, and long-term skill development through "
        "personalized roadmaps."
    )
    add_body_text(doc,
        "The system architecture - React 18 frontend, FastAPI backend, Supabase PostgreSQL database, "
        "and Google Gemini AI - provides a scalable, secure, and maintainable foundation. The "
        "database design with Row-Level Security, automated triggers, and comprehensive indexing "
        "ensures data integrity and per-user isolation. The backend's structured prompt engineering "
        "with Pydantic-validated AI response schemas produces reliable, machine-readable AI outputs "
        "that drive the platform's analysis and generation capabilities."
    )
    add_body_text(doc,
        "The implemented backend test suite validates critical interview lifecycle properties "
        "including session ownership enforcement, duplicate prevention, and AI evaluation failure "
        "handling. The subject ingestion pipeline provides an automated mechanism for populating "
        "the academic preparation curriculum from NPTEL materials. The frontend delivers a modern, "
        "responsive interface using Tailwind CSS and Radix UI components with micro-animations "
        "and accessible interaction patterns."
    )
    add_body_text(doc,
        "CrackIt bridges the gap between academic curricula and industry expectations by combining "
        "AI-powered objective feedback with structured learning content and simulated interview "
        "experience. The platform's design positions it as both an immediately useful preparation "
        "tool and a scalable EdTech product foundation with significant potential for "
        "commercialization and institutional adoption."
    )

    add_section_heading(doc, "9.2", "Future Scope")
    add_body_text(doc,
        "The SRS defines future enhancements as Version 2.0 scope, and the following developments "
        "represent logical extensions of the current platform:"
    )
    bullets = [
        "Voice-based AI Interviews: Full-duplex speech interviews using speech-to-text and "
        "text-to-speech integration, enabling a more realistic interview simulation experience.",
        "Video Interview Analysis: Webcam-based sessions with computer vision analysis of "
        "body language, eye contact, and facial expression for holistic candidate assessment.",
        "Real-Time Coding Assessment: Integrated code editor with sandboxed execution engine "
        "supporting multiple programming languages and automated test-case evaluation.",
        "Company-Specific Preparation: Tailored question banks, evaluation rubrics, and "
        "interview style simulations for specific companies (FAANG, product startups, etc.).",
        "AI Career Mentor: A persistent, long-term career coaching agent that tracks progress "
        "across multiple preparation sessions and adjusts recommendations over time.",
        "Job Recommendation System: Integration with job posting aggregators to match the user's "
        "analyzed profile to available openings and suggest targeted preparation.",
        "Native Mobile Application: Android and iOS clients providing a mobile-optimized "
        "experience, including offline content access and push notifications.",
        "Multilingual Support: Platform content and UI localization for Hindi, Gujarati, and "
        "other regional languages to increase accessibility.",
        "Gamification: Experience points, leaderboards, streak rewards, and achievement badges "
        "to improve long-term engagement and motivation.",
        "Recruiter Dashboard: An employer-facing portal for posting custom assessments, "
        "reviewing candidate reports, and managing hiring pipelines.",
        "Advanced Analytics: Aggregate analytics for academic institutions and administrators, "
        "enabling cohort-level performance tracking and curriculum gap analysis.",
    ]
    for b in bullets:
        add_bullet(doc, b)

    add_page_break(doc)


# ─────────────────────────────────────────────
# REFERENCES
# ─────────────────────────────────────────────

def build_references(doc):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    r = p.add_run("REFERENCES")
    r.bold = True; r.font.name = "Times New Roman"; r.font.size = Pt(16)
    set_paragraph_spacing(p, space_before=0, space_after=24)

    add_body_text(doc,
        "All references are cited in the IEEE style and arranged in alphabetical order by author "
        "or organization, as required by the college guidelines. Each reference is accompanied by "
        "a descriptive paragraph explaining the material and its relevance to this project."
    )

    refs = [
        ("[1]", "Brown, T., Mann, B., Ryder, N., et al., \"Language Models are Few-Shot Learners,\" "
         "Advances in Neural Information Processing Systems, vol. 33, pp. 1877-1901, 2020.",
         "This foundational paper introduced GPT-3 and demonstrated that large language models can "
         "perform complex tasks from a small number of examples. Its findings on few-shot learning "
         "capability are directly relevant to CrackIt's use of prompt engineering to elicit "
         "structured evaluation and question generation from the Gemini API."),

        ("[2]", "European Union, General Data Protection Regulation (GDPR), Regulation (EU) 2016/679, "
         "Official Journal of the European Union, 2016. [Online]. Available: https://gdpr-info.eu/",
         "The GDPR establishes data protection rights for individuals within the European Union. "
         "CrackIt's non-functional requirements (NFR-COM-01, NFR-PRV-01) include support for "
         "GDPR data-subject rights such as data export and account deletion, guided by this regulation."),

        ("[3]", "Google LLC, Gemini API Documentation, Google for Developers, 2024. [Online]. "
         "Available: https://ai.google.dev/gemini-api/docs. Accessed: October 2026.",
         "The official Gemini API documentation describes the capabilities, model variants, "
         "structured output features, and request/response formats for the Google Gemini family of "
         "large language models. CrackIt's AI integration layer is built according to these "
         "specifications, using structured JSON output validated against Pydantic schemas."),

        ("[4]", "InterviewBit (Scaler), Interview Preparation Platform, 2024. [Online]. "
         "Available: https://www.interviewbit.com. Accessed: October 2026.",
         "InterviewBit is a commercial interview preparation platform offering structured learning "
         "tracks, coding problems, and peer-scheduled mock interviews. The platform's features were "
         "studied as part of the existing systems analysis in Chapter 2, identifying the absence "
         "of AI-powered resume analysis and automated evaluation as key limitations."),

        ("[5]", "LeetCode LLC, LeetCode Platform, 2024. [Online]. "
         "Available: https://leetcode.com. Accessed: October 2026.",
         "LeetCode is a widely used platform for algorithmic coding practice, offering a large "
         "repository of programming problems, timed contests, and company-specific question "
         "sets. Its focus on code execution metrics without qualitative communication evaluation "
         "was identified as a limitation relative to CrackIt's comprehensive multi-dimensional "
         "assessment approach."),

        ("[6]", "Pressman, R. S., Software Engineering: A Practitioner's Approach, 8th ed., "
         "McGraw-Hill Education, New York, 2014.",
         "Pressman's Software Engineering textbook provides the theoretical foundation for "
         "software development lifecycle models, requirements engineering, system design, testing "
         "strategies, and project management. Chapter 3 (System Analysis) and Chapter 6 (Testing) "
         "of this report follow the structured analysis and V&V approaches recommended by Pressman."),

        ("[7]", "Somerville, I., Software Engineering, 10th ed., Pearson Education, Harlow, 2016.",
         "Sommerville's Software Engineering textbook provides comprehensive coverage of "
         "requirements engineering (SRS preparation), architectural design, component design, "
         "testing, and software quality. The IEEE 830-compliant SRS structure and the system design "
         "approach used in CrackIt's SRS (SRS-AIIPP-2026-001) are informed by Sommerville's "
         "methodology for specifying and designing large software systems."),

        ("[8]", "Supabase Inc., Supabase Documentation: Database, Auth, and Storage, 2024. "
         "[Online]. Available: https://supabase.com/docs. Accessed: October 2026.",
         "The Supabase documentation describes the platform's PostgreSQL database features, "
         "authentication system (JWT-based, email verification, OAuth), Row-Level Security "
         "policies, and S3-compatible object storage. CrackIt's database design, authentication "
         "implementation, and storage integration follow the patterns and APIs described in "
         "this documentation."),

        ("[9]", "Tiangolo, S., FastAPI Documentation, 2024. [Online]. "
         "Available: https://fastapi.tiangolo.com. Accessed: October 2026.",
         "FastAPI's official documentation describes the ASGI-based Python framework's features "
         "including type-hinted route definitions, automatic OpenAPI schema generation, Pydantic "
         "v2 integration, dependency injection, and CORS middleware. CrackIt's backend is "
         "implemented using FastAPI v0.141.1, following the patterns and best practices documented "
         "in this reference."),

        ("[10]", "Wei, J., Wang, X., Schuurmans, D., et al., \"Chain-of-Thought Prompting Elicits "
         "Reasoning in Large Language Models,\" Advances in Neural Information Processing Systems, "
         "vol. 35, pp. 24824-24837, 2022.",
         "This research paper introduced chain-of-thought prompting as a technique for eliciting "
         "structured reasoning from large language models. The structured evaluation prompts used "
         "in CrackIt's answer evaluation service (AnswerEvaluationAI schema with rubric decomposition) "
         "and interview report generation (InterviewReportAI) are informed by the prompting "
         "strategies described in this work."),
    ]

    for ref_num, citation, description in refs:
        # Citation line
        para = doc.add_paragraph()
        para.alignment = WD_ALIGN_PARAGRAPH.JUSTIFY
        para.paragraph_format.space_before = Pt(0)
        para.paragraph_format.space_after = Pt(4)
        para.paragraph_format.line_spacing_rule = WD_LINE_SPACING.MULTIPLE
        para.paragraph_format.line_spacing = 1.5
        para.paragraph_format.left_indent = Inches(0.4)
        para.paragraph_format.first_line_indent = Inches(-0.4)
        r = para.add_run(f"{ref_num} {citation}")
        r.font.name = "Times New Roman"; r.font.size = Pt(12)

        # Description paragraph
        add_body_text(doc, description)

    add_page_break(doc)


# ─────────────────────────────────────────────
# APPENDICES
# ─────────────────────────────────────────────

def build_appendices(doc):
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.LEFT
    r = p.add_run("APPENDICES")
    r.bold = True; r.font.name = "Times New Roman"; r.font.size = Pt(16)
    set_paragraph_spacing(p, space_before=0, space_after=24)

    # Appendix A
    add_section_heading(doc, "APPENDIX A:", "Database Schema - Selected Key Tables")
    add_body_text(doc,
        "The complete database schema is defined in database/schema.sql. The following table presents "
        "the interview_sessions table schema as a representative example of the database design."
    )

    add_table_caption(doc, "A.1", "interview_sessions Table Schema")
    schema_headers = ["Column", "Data Type", "Constraints", "Description"]
    schema_rows = [
        ("id", "BIGINT", "PRIMARY KEY, GENERATED ALWAYS AS IDENTITY", "Unique session identifier"),
        ("user_id", "UUID", "NOT NULL, FK → users(id) ON DELETE CASCADE", "Owning user reference"),
        ("interview_type", "VARCHAR(30)", "CHECK IN ('HR','Technical','Behavioral')", "Interview category"),
        ("target_role", "VARCHAR(100)", "-", "Job role being practiced"),
        ("difficulty", "VARCHAR(20)", "CHECK IN ('Easy','Medium','Hard')", "Session difficulty level"),
        ("status", "VARCHAR(20)", "DEFAULT 'in_progress'", "Session lifecycle state"),
        ("started_at", "TIMESTAMPTZ", "DEFAULT NOW()", "Session start timestamp"),
        ("ended_at", "TIMESTAMPTZ", "-", "Session end timestamp (NULL until ended)"),
        ("updated_at", "TIMESTAMPTZ", "AUTO-UPDATED BY TRIGGER", "Last modification timestamp"),
    ]
    add_simple_table(doc, schema_headers, schema_rows)

    # Appendix B
    add_section_heading(doc, "APPENDIX B:", "API Endpoint Summary")
    add_body_text(doc,
        "The complete API is documented via Swagger UI at /docs when the FastAPI backend is running. "
        "Table B.1 presents the principal endpoints."
    )

    add_table_caption(doc, "B.1", "Principal API Endpoints")
    api_headers = ["Endpoint", "Method", "Auth Required", "Purpose"]
    api_rows = [
        ("/auth/register", "POST", "No", "Register a new user account"),
        ("/auth/login", "POST", "No", "Authenticate and issue JWT"),
        ("/auth/me", "GET", "Yes", "Retrieve current user profile"),
        ("/profile", "GET / PUT", "Yes", "Retrieve or update user profile"),
        ("/settings", "GET / PUT", "Yes", "Retrieve or update user settings"),
        ("/resume", "POST", "Yes", "Upload and analyze resume"),
        ("/resume/{id}", "GET / DELETE", "Yes", "Retrieve or delete resume analysis"),
        ("/linkedin", "POST", "Yes", "Analyze LinkedIn profile URL or content"),
        ("/projects", "POST", "Yes", "Submit project for analysis"),
        ("/subjects", "GET", "Yes", "List all subjects and topics"),
        ("/subjects/{id}/topics", "GET", "Yes", "Get topics for a subject"),
        ("/domains", "GET", "Yes", "List professional domains"),
        ("/domains/{id}/roadmap", "POST", "Yes", "Generate domain-specific roadmap"),
        ("/interview/start", "POST", "Yes", "Create and start a mock interview session"),
        ("/interview/{id}/answer", "POST", "Yes", "Submit answer; receive AI evaluation"),
        ("/interview/{id}/end", "POST", "Yes", "End session and trigger evaluation report"),
        ("/reports", "GET", "Yes", "List all interview reports for user"),
        ("/reports/{id}", "GET", "Yes", "Retrieve specific interview report"),
        ("/reports/{id}/pdf", "GET", "Yes", "Download interview report as PDF"),
        ("/roadmap/generate", "POST", "Yes", "Generate personalized learning roadmap"),
        ("/dashboard", "GET", "Yes", "Retrieve aggregated dashboard KPIs and charts"),
        ("/notifications", "GET / PATCH", "Yes", "List notifications or mark as read"),
    ]
    add_simple_table(doc, api_headers, api_rows)

    # Appendix C
    add_section_heading(doc, "APPENDIX C:", "Abbreviations and Glossary")
    add_table_caption(doc, "C.1", "Abbreviations Used in This Report")
    abbrev_headers = ["Abbreviation", "Expansion", "Context"]
    abbrev_rows = [
        ("AI", "Artificial Intelligence", "AI-powered features throughout the platform"),
        ("AIIPP", "AI-Powered Interview Preparation Platform", "Official project name in SRS"),
        ("API", "Application Programming Interface", "Backend REST API, Gemini API, Supabase API"),
        ("ASGI", "Asynchronous Server Gateway Interface", "FastAPI runtime protocol"),
        ("ATS", "Applicant Tracking System", "Resume analysis scoring metric"),
        ("BaaS", "Backend-as-a-Service", "Supabase service category"),
        ("CDN", "Content Delivery Network", "Vercel edge delivery for frontend"),
        ("CORS", "Cross-Origin Resource Sharing", "HTTP header policy for frontend-backend communication"),
        ("DOCX", "Office Open XML Document", "Word document format for resume uploads"),
        ("DSA", "Data Structures and Algorithms", "Subject in Subject Preparation module"),
        ("GDPR", "General Data Protection Regulation", "EU data privacy compliance framework"),
        ("HMR", "Hot Module Replacement", "Vite development server feature"),
        ("HTTPS", "HyperText Transfer Protocol Secure", "Encrypted transport protocol"),
        ("JWT", "JSON Web Token", "Authentication token format"),
        ("KPI", "Key Performance Indicator", "Dashboard metrics"),
        ("LLM", "Large Language Model", "AI model category; Gemini is an LLM"),
        ("NFR", "Non-Functional Requirement", "Quality attribute requirements"),
        ("NPTEL", "National Programme on Technology Enhanced Learning", "Source for subject content"),
        ("ORM", "Object-Relational Mapping", "Database abstraction layer"),
        ("PDF", "Portable Document Format", "Resume upload format; report download format"),
        ("PII", "Personally Identifiable Information", "User data requiring privacy protection"),
        ("RBAC", "Role-Based Access Control", "Authorization model"),
        ("RLS", "Row-Level Security", "PostgreSQL database access control feature"),
        ("SPA", "Single-Page Application", "Frontend architecture pattern"),
        ("SRS", "Software Requirements Specification", "Project requirements document"),
        ("TLS", "Transport Layer Security", "Cryptographic protocol for HTTPS"),
        ("UI/UX", "User Interface / User Experience", "Frontend design disciplines"),
    ]
    add_simple_table(doc, abbrev_headers, abbrev_rows)


# ─────────────────────────────────────────────
# MAIN
# ─────────────────────────────────────────────

def main():
    doc = Document()

    # Set default font
    from docx.oxml.ns import qn
    style = doc.styles['Normal']
    style.font.name = 'Times New Roman'
    style.font.size = Pt(12)

    set_page_margins(doc)

    # Front matter (no header/footer initially - will apply after)
    build_cover_page(doc)
    build_certificate(doc, "Dhruti Movaliya", "24DCS057")
    build_certificate(doc, "Dhrupal Godhani", "24DCS029")
    build_declaration(doc)
    build_toc(doc)
    build_abstract(doc)

    # Chapters
    build_chapter1(doc)
    build_chapter2(doc)
    build_chapter3(doc)
    build_chapter4(doc)
    build_chapter5(doc)
    build_chapter6(doc)
    build_chapter7(doc)
    build_chapter8(doc)
    build_chapter9(doc)
    build_references(doc)
    build_appendices(doc)

    # Add header/footer
    add_header_footer(doc, project_id="24DCS057 & 24DCS029")

    os.makedirs(OUTPUT_DIR, exist_ok=True)
    doc.save(OUTPUT_DOCX)
    print(f"Report saved to: {OUTPUT_DOCX}")
    print(f"File size: {os.path.getsize(OUTPUT_DOCX):,} bytes")


if __name__ == "__main__":
    main()
