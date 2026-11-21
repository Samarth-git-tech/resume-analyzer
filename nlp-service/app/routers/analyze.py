from fastapi import APIRouter, Depends
from app.auth import verify_nlp_key
from app.schemas.analyze import AnalyzeRequest, AnalyzeResponse
from app.core.normalizer import normalize_text
from app.core.section_detector import detect_sections
from app.core.skill_detector import detector
from app.core.completeness import calculate_completeness
from app.core.suggestions import generate_suggestions

router = APIRouter(tags=["Analysis"], dependencies=[Depends(verify_nlp_key)])

@router.post("/analyze", response_model=AnalyzeResponse)
def analyze_resume(payload: AnalyzeRequest):
    """
    Analyzes resume text against required target role skills.
    Normalizes required skills through synonyms.json, compares against detected skills,
    computes coverage percentage, completeness score, and generates actionable suggestions.
    """
    cleaned_text = normalize_text(payload.text)
    section_data = detect_sections(cleaned_text)
    sections = section_data["sections"]
    section_flags = section_data["flags"]

    # Detect all skills in resume
    detected_skills = detector.detect_skills(cleaned_text, skills_section_text=sections.get("skills", ""))
    detected_set = set(detected_skills)

    # Normalize required skills through synonyms.json
    normalized_required = []
    seen = set()
    for req in payload.required_skills:
        canonical = detector.normalize_skill_name(req)
        if canonical not in seen:
            seen.add(canonical)
            normalized_required.append(canonical)

    req_set = set(normalized_required)
    matched_skills = sorted(list(req_set.intersection(detected_set)))
    missing_skills = sorted(list(req_set.difference(detected_set)))

    coverage = round((len(matched_skills) / len(normalized_required) * 100.0), 1) if normalized_required else 100.0
    completeness = calculate_completeness(cleaned_text, section_flags, detected_skills)
    suggestions = generate_suggestions(missing_skills, completeness["missing_items"])

    return AnalyzeResponse(
        matched_skills=matched_skills,
        missing_skills=missing_skills,
        coverage_percent=coverage,
        completeness_score=completeness["score_percent"],
        suggestions=suggestions,
        details={
            "normalized_required_skills": normalized_required,
            "all_detected_skills": detected_skills,
            "completeness": completeness
        }
    )

