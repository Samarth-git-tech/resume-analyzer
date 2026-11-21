import pytest
from app.core.skill_detector import detector

def test_skill_boundary_edge_cases():
    """
    Tests exact boundary conditions required by build spec:
    - "I know Python." -> detects python
    - "Python/Django" -> detects python, django
    - "(Java)" -> detects java
    - "C++, C#" -> detects c++, c#
    - "node.js" -> detects node.js
    """
    text = "I know Python. Also build with Python/Django. Familiar with (Java). Developed in C++, C# and node.js."
    detected = detector.detect_skills(text)

    assert "python" in detected
    assert "django" in detected
    assert "java" in detected
    assert "c++" in detected
    assert "c#" in detected
    assert "node.js" in detected

def test_java_versus_javascript_trap():
    """Trap check: A text that mentions Javascript must NOT detect Java."""
    text = "Built interactive web applications using Javascript and React."
    detected = detector.detect_skills(text)

    assert "javascript" in detected
    assert "react" in detected
    assert "java" not in detected, "Word boundary failed: 'java' was erroneously matched inside 'javascript'"

def test_c_versus_cpp_and_csharp():
    """C must not match inside C++ or C# unless standalone."""
    text_cpp = "Experienced C++ and C# developer."
    detected = detector.detect_skills(text_cpp)
    assert "c++" in detected
    assert "c#" in detected
    assert "c" not in detected, "'c' was erroneously matched inside 'c++' or 'c#'"

def test_ambiguous_terms_rules():
    """
    Ambiguous terms count ONLY if:
    1. Inside detected skills section, OR
    2. On a line with another non-ambiguous technical skill (soft skills do not count).
    """
    # Negative case: "excel in teamwork" has ambiguous 'excel' with soft skill 'teamwork'
    neg_text = "I always strive to excel in teamwork and leadership."
    neg_detected = detector.detect_skills(neg_text)
    assert "excel" not in neg_detected, "'excel' should not be detected when used as an English verb"
    assert "teamwork" in neg_detected

    # Positive case A: On line with another non-ambiguous technical skill (SQL)
    pos_line_text = "Used Excel and SQL for reporting and data analysis."
    pos_detected = detector.detect_skills(pos_line_text)
    assert "excel" in pos_detected, "'excel' should be detected when accompanied by SQL on the same line"
    assert "sql" in pos_detected

    # Positive case B: In dedicated skills section
    skills_sec_text = "Go, R, C, TypeScript, PostgreSQL"
    detected_in_sec = detector.detect_skills(skills_sec_text, skills_section_text=skills_sec_text)
    assert "go" in detected_in_sec
    assert "r" in detected_in_sec
    assert "c" in detected_in_sec
    assert "typescript" in detected_in_sec

def test_synonyms_mapping():
    """Verifies that synonym terms map to their canonical skills."""
    text = "Experience with ML, k8s orchestration, postgres databases, and golang microservices."
    detected = detector.detect_skills(text)

    assert "machine learning" in detected
    assert "kubernetes" in detected
    assert "postgresql" in detected
    assert "go" in detected

def test_case_insensitivity():
    text = "Skilled in PYTHON, PyThOn, and python."
    detected = detector.detect_skills(text)
    assert detected.count("python") == 1

def test_ignore_urls_and_emails_in_skill_matching():
    """
    A GitHub link in the contact line does not detect 'github',
    while 'Git and GitHub' in the Skills section does.
    """
    # Case A: GitHub link only in contact line
    contact_only_text = """
    Bob Martin
    Email: bob.martin@github.com | Profile: https://github.com/bobmartin
    Summary: Software developer.
    Skills
    Python, SQL, Docker
    """
    detected_contact = detector.detect_skills(
        contact_only_text,
        skills_section_text="Python, SQL, Docker"
    )
    assert "github" not in detected_contact, "'github' should not be detected from a URL or email address"
    assert "python" in detected_contact
    assert "sql" in detected_contact
    assert "docker" in detected_contact

    # Case B: 'Git and GitHub' in Skills section
    skills_section_text = """
    Bob Martin
    Email: bob.martin@example.com | Profile: https://example.com/bob
    Skills
    Git and GitHub, Python, SQL
    """
    detected_skills = detector.detect_skills(
        skills_section_text,
        skills_section_text="Git and GitHub, Python, SQL"
    )
    assert "github" in detected_skills
    assert "git" in detected_skills

def test_concept_terms_detection():
    """
    Verifies that all 10 core non-ambiguous concept terms are accurately detected.
    """
    text = (
        "Experienced in microservices, distributed systems, system design, and API design. "
        "Proficient in data structures, algorithms, machine learning, unit testing, "
        "responsive design, and version control."
    )
    detected = detector.detect_skills(text)
    concepts = [
        "microservices", "distributed systems", "system design", "api design",
        "data structures", "algorithms", "machine learning", "unit testing",
        "responsive design", "version control"
    ]
    for c in concepts:
        assert c in detected, f"Concept term '{c}' was not detected"

def test_git_and_bash_not_ambiguous():
    """
    Git and Bash are core non-ambiguous skills.
    'Pushed code to Git daily' in an Experience section detects git
    with no other tech term on the line.
    """
    text = (
        "Experience\n"
        "Software Engineer at Acme (2022 - Present)\n"
        "Pushed code to Git daily and managed pull requests.\n"
        "Wrote automation scripts using Bash for server maintenance.\n"
    )
    detected = detector.detect_skills(text)
    assert "git" in detected, "'git' should be detected even without other tech terms on the line"
    assert "bash" in detected, "'bash' should be detected even without other tech terms on the line"

def test_url_stripping_keeps_dotted_skills():
    """
    URL and email stripping must not remove skills containing dots:
    A Skills section with 'Node.js, Vue.js' still detects node.js and vue.js,
    while 'github.com/jane' in the contact line detects nothing.
    """
    text = (
        "Jane Doe\n"
        "Contact: github.com/jane | Email: jane@example.com\n"
        "Skills\n"
        "Node.js, Vue.js, React\n"
    )
    detected = detector.detect_skills(text, skills_section_text="Node.js, Vue.js, React")
    assert "node.js" in detected, "'node.js' was erroneously stripped"
    assert "vue.js" in detected, "'vue.js' was erroneously stripped"
    assert "react" in detected
    assert "github" not in detected, "'github' from 'github.com/jane' must not be detected"

