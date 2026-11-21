from pydantic import BaseModel, Field
from typing import List, Dict, Any

class AnalyzeRequest(BaseModel):
    text: str = Field(..., description="Resume text to analyze")
    required_skills: List[str] = Field(default_factory=list, description="List of skills required for the target role")

class AnalyzeResponse(BaseModel):
    matched_skills: List[str]
    missing_skills: List[str]
    coverage_percent: float
    completeness_score: float
    suggestions: List[str]
    details: Dict[str, Any]

