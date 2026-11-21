from fastapi import APIRouter, Depends, UploadFile, File, HTTPException, status
from fastapi.responses import JSONResponse
from app.auth import verify_nlp_key
from app.schemas.parse import ParseResponse
from app.core.extractor import extract_text, ExtractionError
from app.core.normalizer import normalize_text
from app.core.section_detector import detect_sections
from app.core.skill_detector import detector
from app.core.completeness import calculate_completeness

router = APIRouter(tags=["Parsing"], dependencies=[Depends(verify_nlp_key)])

@router.post("/parse", response_model=ParseResponse)
async def parse_resume(file: UploadFile = File(...)):
    """
    Extracts text from PDF, DOCX, or TXT resumes (up to 5 MB).
    Detects semantic sections, extracts technical and soft skills,
    and calculates 6-point profile completeness.
    """
    try:
        content = await file.read()
        raw_text = extract_text(content, file.filename or "resume")
    except ExtractionError as e:
        return JSONResponse(
            status_code=422,
            content={"error": e.code, "detail": e.detail}
        )
    except Exception as e:
        return JSONResponse(
            status_code=422,
            content={"error": "EXTRACTION_FAILED", "detail": f"Failed to extract document: {str(e)}"}
        )

    cleaned_text = normalize_text(raw_text)
    section_data = detect_sections(cleaned_text)
    sections = section_data["sections"]
    section_flags = section_data["flags"]

    skills = detector.detect_skills(cleaned_text, skills_section_text=sections.get("skills", ""))
    completeness = calculate_completeness(cleaned_text, section_flags, skills)

    return ParseResponse(
        cleaned_text=cleaned_text,
        detected_skills=skills,
        sections=sections,
        contact_flags=completeness["contact_flags"],
        completeness=completeness
    )

