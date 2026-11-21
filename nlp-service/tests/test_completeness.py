import pytest
from app.core.completeness import calculate_completeness
from app.core.section_detector import detect_sections

def test_complete_resume_score():
    text = """
    Jane Doe
    Email: jane.doe@example.com | Phone: (555) 010-1234 | GitHub: https://github.com/janedoe

    Professional Summary
    Experienced software engineer.

    Skills
    Python, TypeScript, React, Docker

    Experience
    Senior Developer at Tech Co (2020 - Present)
    Developed cloud applications.

    Education
    B.S. in Computer Science, Tech University
    """
    sections = detect_sections(text)
    result = calculate_completeness(text, sections["flags"], ["python", "react"])

    assert result["points"] == 6
    assert result["score_percent"] == 100.0
    assert len(result["missing_items"]) == 0
    assert result["checklist"]["contact_info"] is True
    assert result["checklist"]["summary"] is True
    assert result["checklist"]["skills"] is True
    assert result["checklist"]["education"] is True
    assert result["checklist"]["experience_or_projects"] is True
    assert result["checklist"]["links"] is True

def test_incomplete_resume_score():
    # Resume missing summary and links
    text = """
    John Smith
    Email: john.smith@example.com

    Skills
    Python, SQL

    Experience
    Developer (2021 - Present)

    Education
    B.S. Mathematics
    """
    sections = detect_sections(text)
    result = calculate_completeness(text, sections["flags"], ["python", "sql"])

    # 4 points: contact (email), skills, experience, education. Missing: summary, links.
    assert result["points"] == 4
    assert result["score_percent"] == round((4 / 6.0) * 100.0, 1)
    assert len(result["missing_items"]) == 2
    assert any("Summary" in item for item in result["missing_items"])
    assert any("link" in item.lower() for item in result["missing_items"])

def test_skills_point_requires_skills_section():
    """
    The skills point must be awarded only when a Skills section exists and contains text,
    not when skills are detected elsewhere in the resume.
    """
    text = """
    Alice Walker
    Email: alice.walker@example.com | Phone: 555-010-9999 | LinkedIn: https://linkedin.com/in/alicewalker

    Summary
    Passionate software developer proficient in Python and React with 3 years of experience.

    Experience
    Software Engineer at Tech Innovations (2021 - Present)
    Built web applications using Python.

    Education
    B.S. in Computer Science, State College
    """
    sections = detect_sections(text)
    skills = ["python", "react"]

    # Verify skills section is absent
    assert sections["flags"]["has_skills"] is False

    result = calculate_completeness(text, sections["flags"], skills)
    assert result["checklist"]["skills"] is False
    assert "Skills section listing your technologies" in result["missing_items"]
    assert result["points"] == 5
    assert result["score_percent"] == round((5 / 6.0) * 100.0, 1)

