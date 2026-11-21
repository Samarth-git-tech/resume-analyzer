import re
from typing import Dict, Any

STANDALONE_PATTERNS = {
    "summary": re.compile(
        r'^(?:(?:\d+\.?\s*)?(?:professional\s+)?summary|profile|about\s+me|(?:career\s+)?objective|executive\s+summary)\b[:\s-]*$',
        re.IGNORECASE
    ),
    "skills": re.compile(
        r'^(?:(?:\d+\.?\s*)?(?:technical\s+|core\s+)?skills|technologies|proficiencies|competencies|tools\s+&\s+technologies)\b[:\s-]*$',
        re.IGNORECASE
    ),
    "experience": re.compile(
        r'^(?:(?:\d+\.?\s*)?(?:work\s+|professional\s+)?experience|employment(?:\s+history)?|work\s+history|experience\s+&\s+internships)\b[:\s-]*$',
        re.IGNORECASE
    ),
    "education": re.compile(
        r'^(?:(?:\d+\.?\s*)?education|academic(?:\s+background|\s+history)?|qualifications|degrees?)\b[:\s-]*$',
        re.IGNORECASE
    ),
    "projects": re.compile(
        r'^(?:(?:\d+\.?\s*)?(?:technical\s+|key\s+|personal\s+)?projects|academic\s+projects)\b[:\s-]*$',
        re.IGNORECASE
    )
}

INLINE_PATTERNS = {
    "summary": re.compile(
        r'^(?:(?:\d+\.?\s*)?(?:professional\s+)?summary|profile|about\s+me|(?:career\s+)?objective|executive\s+summary)\s*:\s*(.+)$',
        re.IGNORECASE
    ),
    "skills": re.compile(
        r'^(?:(?:\d+\.?\s*)?(?:technical\s+|core\s+)?skills|technologies|proficiencies|competencies|tools\s+&\s+technologies)\s*:\s*(.+)$',
        re.IGNORECASE
    ),
    "experience": re.compile(
        r'^(?:(?:\d+\.?\s*)?(?:work\s+|professional\s+)?experience|employment(?:\s+history)?|work\s+history|experience\s+&\s+internships)\s*:\s*(.+)$',
        re.IGNORECASE
    ),
    "education": re.compile(
        r'^(?:(?:\d+\.?\s*)?education|academic(?:\s+background|\s+history)?|qualifications|degrees?)\s*:\s*(.+)$',
        re.IGNORECASE
    ),
    "projects": re.compile(
        r'^(?:(?:\d+\.?\s*)?(?:technical\s+|key\s+|personal\s+)?projects|academic\s+projects)\s*:\s*(.+)$',
        re.IGNORECASE
    )
}

def detect_sections(raw_text: str) -> Dict[str, Any]:
    """
    Splits resume text into semantic sections based on common headings.
    Supports both standalone headings ("Summary") and inline headings ("Summary: ...").
    Returns section contents and presence flags.
    """
    lines = raw_text.splitlines()
    current_section = None
    section_buffers: Dict[str, list] = {
        "summary": [],
        "skills": [],
        "experience": [],
        "education": [],
        "projects": []
    }

    for line in lines:
        stripped = line.strip()
        if not stripped:
            if current_section:
                section_buffers[current_section].append("")
            continue

        clean_candidate = re.sub(r'^[#*\-•\s]+', '', stripped).strip()

        # Check standalone pattern first
        matched_section = None
        for sec_name, pattern in STANDALONE_PATTERNS.items():
            if pattern.match(clean_candidate):
                matched_section = sec_name
                break

        if matched_section:
            current_section = matched_section
            continue

        # Check inline pattern
        matched_inline = None
        remainder_text = ""
        for sec_name, pattern in INLINE_PATTERNS.items():
            m = pattern.match(clean_candidate)
            if m:
                matched_inline = sec_name
                remainder_text = m.group(1).strip()
                break

        if matched_inline:
            current_section = matched_inline
            if remainder_text:
                section_buffers[current_section].append(remainder_text)
            continue

        if current_section:
            section_buffers[current_section].append(stripped)

    sections_text = {k: "\n".join(v).strip() for k, v in section_buffers.items()}

    return {
        "sections": sections_text,
        "flags": {
            "has_summary": len(sections_text["summary"]) > 0,
            "has_skills": len(sections_text["skills"]) > 0,
            "has_experience": len(sections_text["experience"]) > 0,
            "has_education": len(sections_text["education"]) > 0,
            "has_projects": len(sections_text["projects"]) > 0,
        }
    }
