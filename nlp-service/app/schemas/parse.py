from pydantic import BaseModel
from typing import List, Dict, Any

class ParseResponse(BaseModel):
    cleaned_text: str
    detected_skills: List[str]
    sections: Dict[str, str]
    contact_flags: Dict[str, bool]
    completeness: Dict[str, Any]

