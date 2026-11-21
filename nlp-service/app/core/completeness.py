import re
from typing import Dict, Any, List

EMAIL_REGEX = re.compile(r'[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+')
PHONE_REGEX = re.compile(r'(?:\+?\d{1,3}[-.\s]?)?\(?\d{3}\)?[-.\s]?\d{3}[-.\s]?\d{4}')
LINK_REGEX = re.compile(r'(?:https?://(?:www\.)?|www\.)(?:github\.com|linkedin\.com|[a-zA-Z0-9-]+\.[a-zA-Z]{2,}(?:/[^\s]*)?)', re.IGNORECASE)

def calculate_completeness(text: str, section_flags: Dict[str, bool], detected_skills: List[str]) -> Dict[str, Any]:
    """
    Computes 6-point completeness score:
    1. Contact details present (email or phone)
    2. Summary or objective present
    3. Skills section present (or detected skills > 0)
    4. Education section present
    5. Experience or projects section present
    6. At least one link (GitHub, LinkedIn or portfolio)
    """
    has_email = bool(EMAIL_REGEX.search(text))
    has_phone = bool(PHONE_REGEX.search(text))
    has_contact = has_email or has_phone

    has_summary = section_flags.get("has_summary", False)
    has_skills = section_flags.get("has_skills", False) or len(detected_skills) > 0
    has_education = section_flags.get("has_education", False)
    has_exp_or_proj = section_flags.get("has_experience", False) or section_flags.get("has_projects", False)
    has_links = bool(LINK_REGEX.search(text))

    checklist = {
        "contact_info": has_contact,
        "summary": has_summary,
        "skills": has_skills,
        "education": has_education,
        "experience_or_projects": has_exp_or_proj,
        "links": has_links,
    }

    missing_items = []
    if not has_contact:
        missing_items.append("Contact details (email or phone number)")
    if not has_summary:
        missing_items.append("Summary or Career Objective section")
    if not has_skills:
        missing_items.append("Skills section listing technical proficiencies")
    if not has_education:
        missing_items.append("Education section highlighting academic background")
    if not has_exp_or_proj:
        missing_items.append("Experience or Projects section demonstrating hands-on work")
    if not has_links:
        missing_items.append("Professional profile link (e.g. GitHub, LinkedIn, or portfolio)")

    points = sum(1 for val in checklist.values() if val)
    percent = round((points / 6.0) * 100.0, 1)

    return {
        "points": points,
        "total_possible": 6,
        "score_percent": percent,
        "checklist": checklist,
        "missing_items": missing_items,
        "contact_flags": {
            "has_email": has_email,
            "has_phone": has_phone,
            "has_links": has_links,
        }
    }

