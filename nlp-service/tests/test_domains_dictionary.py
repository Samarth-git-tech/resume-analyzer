"""Validate domains.json schema, keyword counts/weights, and alignment with skills.json."""
import json
import os

from app.core.skill_detector import detector

DOMAINS_FILE = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "app", "data", "domains.json")
)

EXPECTED_DOMAINS = {
    "Frontend",
    "Backend",
    "Full Stack",
    "Data Science and ML",
    "Data Analyst",
    "DevOps and Cloud",
    "Mobile",
    "QA and Testing",
    "Cybersecurity",
    "UI/UX",
}

# Domain-level terms that are not standalone skills in skills.json
ALLOWED_NON_SKILL_KEYWORDS = {
    "mobile",
    "ios",
    "android",
    "cybersecurity",
    "penetration testing",
    "siem",
    "vulnerability assessment",
    "incident response",
    "wireshark",
    "owasp",
    "nmap",
    "threat detection",
    "firewall",
}


def test_domains_json_structure_and_skills():
    with open(DOMAINS_FILE, encoding="utf-8") as f:
        data = json.load(f)

    domains = data.get("domains", {})
    assert set(domains.keys()) == EXPECTED_DOMAINS
    assert "Other" not in domains

    known_skills = {s["name"].lower() for s in detector.skills}

    for domain_name, cfg in domains.items():
        desc = cfg.get("description", "").strip()
        assert desc, f"{domain_name}: missing description"

        keywords = cfg.get("keywords", {})
        assert 12 <= len(keywords) <= 18, f"{domain_name}: expected 12-18 keywords, got {len(keywords)}"

        for kw, weight in keywords.items():
            assert isinstance(weight, int) and 1 <= weight <= 3, (
                f"{domain_name}: keyword '{kw}' has invalid weight {weight}"
            )
            canonical = detector.normalize_skill_name(kw)
            if kw.lower() not in ALLOWED_NON_SKILL_KEYWORDS:
                assert canonical in known_skills, (
                    f"{domain_name}: skill keyword '{kw}' -> '{canonical}' not found in skills.json"
                )
