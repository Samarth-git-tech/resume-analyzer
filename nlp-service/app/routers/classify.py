from fastapi import APIRouter, Depends

from app.auth import verify_nlp_key
from app.core.domain_classifier import classifier
from app.schemas.classify import ClassifyRequest, ClassifyResponse

router = APIRouter(tags=["Classification"], dependencies=[Depends(verify_nlp_key)])


@router.post("/classify", response_model=ClassifyResponse)
def classify_resume(payload: ClassifyRequest):
    """
    Classifies resume text and extracted skills into scored technical domains
    using hybrid keyword rules and embedding similarity (or rules-only fallback).
    """
    result = classifier.classify(payload.text, payload.skills)
    return ClassifyResponse(**result)
