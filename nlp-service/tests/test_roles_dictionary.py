"""Every skill in the server's roles.json must resolve to a skill the NLP service knows."""
import json
import os

from app.core.skill_detector import detector

ROLES_FILE = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "..", "server", "src", "data", "roles.json")
)


def test_all_role_skills_exist_in_dictionary():
    with open(ROLES_FILE, encoding="utf-8") as f:
        roles = json.load(f)["roles"]
    known = {s["name"] for s in detector.skills}
    assert roles, "roles.json is empty"
    for role in roles:
        for skill in role["skills"]:
            canonical = detector.normalize_skill_name(skill)
            assert canonical in known, f"{role['id']}: '{skill}' -> '{canonical}' is not in skills.json"
