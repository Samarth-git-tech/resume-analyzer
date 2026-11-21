import json
import os
import re
from typing import List, Dict, Set, Tuple

DATA_DIR = os.path.join(os.path.dirname(__file__), "..", "data")
SKILLS_FILE = os.path.join(DATA_DIR, "skills.json")
SYNONYMS_FILE = os.path.join(DATA_DIR, "synonyms.json")

class SkillDetector:
    def __init__(self):
        self.skills: List[Dict] = []
        self.synonyms: Dict[str, str] = {}
        self.skill_map: Dict[str, Dict] = {}  # canonical_name -> dict
        self.ambiguous_skills: Set[str] = set()
        self.technical_non_ambiguous: Set[str] = set()
        self.patterns: List[Tuple[str, re.Pattern, bool]] = []
        self._load_data()

    def _load_data(self):
        with open(SKILLS_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
            self.skills = data.get("skills", [])

        with open(SYNONYMS_FILE, "r", encoding="utf-8") as f:
            syn_data = json.load(f)
            self.synonyms = {k.lower(): v.lower() for k, v in syn_data.get("synonyms", {}).items()}

        for item in self.skills:
            canonical = item["name"].lower()
            category = item.get("category", "other")
            is_ambiguous = item.get("ambiguous", False)

            self.skill_map[canonical] = item
            if is_ambiguous:
                self.ambiguous_skills.add(canonical)
            elif category != "soft_skills":
                self.technical_non_ambiguous.add(canonical)

        # Build compiled regex patterns
        # For each canonical skill and each synonym pointing to it
        all_terms: Dict[str, str] = {}  # variant -> canonical
        for canonical in self.skill_map:
            all_terms[canonical] = canonical

        for alias, canonical in self.synonyms.items():
            if canonical in self.skill_map:
                all_terms[alias] = canonical

        for term, canonical in all_terms.items():
            is_ambiguous = canonical in self.ambiguous_skills
            # Boundary rule:
            # Lookbehind: (?<![a-zA-Z0-9])
            # Lookahead: (?![a-zA-Z0-9+#]|\.[a-zA-Z])
            pattern_str = r'(?<![a-zA-Z0-9])' + re.escape(term) + r'(?![a-zA-Z0-9+#]|\.[a-zA-Z])'
            compiled = re.compile(pattern_str, re.IGNORECASE)
            self.patterns.append((canonical, compiled, is_ambiguous))

    def detect_skills(self, text: str, skills_section_text: str = "") -> List[str]:
        """
        Detects skills from raw text.
        Ambiguous skills are counted ONLY if:
        1. They occur inside the skills_section_text, OR
        2. They occur on a line that contains at least one other non-ambiguous technical skill.
        """
        lines = text.splitlines()
        detected_canonical: Set[str] = set()

        # Step 1: Detect non-ambiguous skills per line and across entire text
        line_tech_non_ambiguous: List[Set[str]] = [set() for _ in lines]
        line_ambiguous_candidates: List[Set[str]] = [set() for _ in lines]

        for canonical, pattern, is_ambiguous in self.patterns:
            if not is_ambiguous:
                # Check lines
                for idx, line in enumerate(lines):
                    if pattern.search(line):
                        line_tech_non_ambiguous[idx].add(canonical)
                        detected_canonical.add(canonical)
            else:
                # Ambiguous: record candidate lines
                for idx, line in enumerate(lines):
                    if pattern.search(line):
                        line_ambiguous_candidates[idx].add(canonical)

        # Step 2: Resolve ambiguous skills
        # Case A: inside skills section
        if skills_section_text:
            for canonical, pattern, is_ambiguous in self.patterns:
                if is_ambiguous and pattern.search(skills_section_text):
                    detected_canonical.add(canonical)

        # Case B: On a line with another non-ambiguous technical skill
        for idx in range(len(lines)):
            non_ambig_on_line = line_tech_non_ambiguous[idx].intersection(self.technical_non_ambiguous)
            if non_ambig_on_line:
                # Ambiguous skills on this line are verified!
                for amb_skill in line_ambiguous_candidates[idx]:
                    detected_canonical.add(amb_skill)

        return sorted(list(detected_canonical))

    def normalize_skill_name(self, skill_name: str) -> str:
        """Resolves synonyms and returns canonical skill name."""
        clean = skill_name.strip().lower()
        if clean in self.synonyms:
            return self.synonyms[clean]
        return clean

detector = SkillDetector()

