from typing import List
from pydantic import BaseModel, Field


class ClassifyRequest(BaseModel):
    text: str = Field(..., description="Cleaned resume text to classify")
    skills: List[str] = Field(
        default_factory=list,
        description="Optional list of pre-extracted skills from the resume",
    )


class DomainScore(BaseModel):
    name: str
    confidence: float
    rule_score: float
    embedding_score: float


class ClassifyResponse(BaseModel):
    domains: List[DomainScore]
    primary_domain: str
    primary_confidence: float
    needs_review: bool
    method: str
