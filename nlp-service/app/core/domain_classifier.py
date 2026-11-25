import json
import os
import re
from typing import Dict, List, Optional, Tuple

from app.config import settings
from app.core.normalizer import normalize_text
from app.core.section_detector import detect_sections
from app.core.skill_detector import DATA_DIR, detector, strip_urls_and_emails

DOMAINS_FILE = os.path.join(DATA_DIR, "domains.json")
EMBEDDING_MODEL_NAME = "all-MiniLM-L6-v2"
CONFIDENCE_THRESHOLD = 0.4
REVIEW_THRESHOLD = 0.5


def is_embeddings_enabled() -> bool:
    """Checks USE_EMBEDDINGS from process env first, falling back to Settings."""
    env_val = os.getenv("USE_EMBEDDINGS")
    if env_val is not None:
        return env_val.strip().lower() not in ("false", "0", "no", "off")
    return settings.USE_EMBEDDINGS


def _compile_whole_word_pattern(term: str) -> re.Pattern:
    """Builds a whole-word boundary pattern matching skill_detector.py rules."""
    pattern_str = r"(?<![a-zA-Z0-9])" + re.escape(term) + r"(?![a-zA-Z0-9+#]|\.[a-zA-Z])"
    return re.compile(pattern_str, re.IGNORECASE)


class DomainClassifier:
    """Hybrid domain classifier combining weighted keyword rules and MiniLM embeddings."""

    def __init__(self, domains_file: str = DOMAINS_FILE):
        self.domains_file = domains_file
        self.domains: Dict[str, Dict] = {}
        self.domain_patterns: Dict[str, List[Tuple[str, int, re.Pattern]]] = {}
        self.max_weights: Dict[str, int] = {}
        self._model = None
        self._description_embeddings: Optional[Dict[str, object]] = None

        self.load_domains()
        if is_embeddings_enabled():
            self._ensure_model_loaded()

    def load_domains(self) -> None:
        """Loads domain definitions, descriptions, and compiled keyword patterns."""
        with open(self.domains_file, "r", encoding="utf-8") as f:
            raw = json.load(f)

        self.domains = raw.get("domains", {})
        self.domain_patterns = {}
        self.max_weights = {}

        for domain_name, cfg in self.domains.items():
            keywords = cfg.get("keywords", {})
            patterns: List[Tuple[str, int, re.Pattern]] = []
            total_weight = 0
            for kw, weight in keywords.items():
                kw_lower = kw.strip().lower()
                w = int(weight)
                total_weight += w
                patterns.append((kw_lower, w, _compile_whole_word_pattern(kw_lower)))
            self.domain_patterns[domain_name] = patterns
            self.max_weights[domain_name] = total_weight

        # Invalidate cached description embeddings if domains are reloaded
        self._description_embeddings = None
        if is_embeddings_enabled() and self._model is not None:
            self._cache_description_embeddings()

    def _ensure_model_loaded(self) -> None:
        """Loads SentenceTransformer once and caches domain description embeddings."""
        if self._model is None:
            from sentence_transformers import SentenceTransformer

            self._model = SentenceTransformer(EMBEDDING_MODEL_NAME)
        if self._description_embeddings is None:
            self._cache_description_embeddings()

    def _cache_description_embeddings(self) -> None:
        """Encodes and caches normalized embeddings for each domain description."""
        names = list(self.domains.keys())
        descriptions = [self.domains[name]["description"] for name in names]
        if not names:
            self._description_embeddings = {}
            return
        vectors = self._model.encode(descriptions, normalize_embeddings=True)
        self._description_embeddings = {
            name: vectors[idx] for idx, name in enumerate(names)
        }

    def _compute_rule_scores(self, text: str, skills: List[str]) -> Dict[str, float]:
        """Computes rule score per domain using normalized skills and whole-word text matching."""
        normalized_skills = {
            detector.normalize_skill_name(s) for s in skills if s and s.strip()
        }

        cleaned_text = normalize_text(text) if text else ""
        text_without_urls = strip_urls_and_emails(cleaned_text) if cleaned_text else ""

        detected_from_text: set[str] = set()
        if cleaned_text:
            sections = detect_sections(cleaned_text).get("sections", {})
            detected_from_text = set(
                detector.detect_skills(
                    cleaned_text, skills_section_text=sections.get("skills", "")
                )
            )

        all_known_skills = normalized_skills.union(detected_from_text)
        scores: Dict[str, float] = {}

        for domain_name, patterns in self.domain_patterns.items():
            max_weight = self.max_weights.get(domain_name, 0)
            if max_weight <= 0:
                scores[domain_name] = 0.0
                continue

            matched_weight = 0
            for kw_lower, weight, pattern in patterns:
                canonical_kw = detector.normalize_skill_name(kw_lower)
                if canonical_kw in all_known_skills or kw_lower in all_known_skills:
                    matched_weight += weight
                    continue

                # For ambiguous skills (e.g., excel, sketch, express), rely on
                # skill_detector's context rules instead of raw prose regex.
                if canonical_kw in detector.ambiguous_skills:
                    continue

                if text_without_urls and pattern.search(text_without_urls):
                    matched_weight += weight

            scores[domain_name] = min(1.0, matched_weight / max_weight)

        return scores

    def _compute_embedding_scores(self, text: str) -> Dict[str, float]:
        """Computes clipped cosine similarity between resume text and cached domain descriptions."""
        if not text or not text.strip():
            return {name: 0.0 for name in self.domains}

        self._ensure_model_loaded()
        import numpy as np

        text_vec = self._model.encode(normalize_text(text), normalize_embeddings=True)
        scores: Dict[str, float] = {}
        for domain_name, desc_vec in self._description_embeddings.items():
            cos_sim = float(np.dot(text_vec, desc_vec))
            scores[domain_name] = max(0.0, min(1.0, cos_sim))
        return scores

    def classify(self, text: str, skills: Optional[List[str]] = None) -> Dict:
        """
        Classifies a resume into weighted technical domains.
        Returns domains >= 0.4 sorted descending, primary_domain, primary_confidence,
        needs_review, and method ("hybrid" or "rules_only").
        """
        skills_list = skills or []
        use_embeddings = is_embeddings_enabled()
        method = "hybrid" if use_embeddings else "rules_only"

        if (not text or not text.strip()) and not skills_list:
            return {
                "domains": [],
                "primary_domain": "Other",
                "primary_confidence": 0.0,
                "needs_review": True,
                "method": method,
            }

        rule_scores = self._compute_rule_scores(text or "", skills_list)
        if use_embeddings:
            embedding_scores = self._compute_embedding_scores(text or "")
        else:
            embedding_scores = {name: 0.0 for name in self.domains}

        scored_domains = []
        for domain_name in self.domains:
            r_score = rule_scores.get(domain_name, 0.0)
            e_score = embedding_scores.get(domain_name, 0.0)
            raw_conf = (0.5 * r_score + 0.5 * e_score) if use_embeddings else r_score
            confidence = round(raw_conf, 2)

            if confidence >= CONFIDENCE_THRESHOLD:
                scored_domains.append(
                    {
                        "name": domain_name,
                        "confidence": confidence,
                        "rule_score": round(r_score, 2),
                        "embedding_score": round(e_score, 2),
                    }
                )

        scored_domains.sort(
            key=lambda d: (-d["confidence"], -d["rule_score"], d["name"])
        )

        if not scored_domains:
            return {
                "domains": [],
                "primary_domain": "Other",
                "primary_confidence": 0.0,
                "needs_review": True,
                "method": method,
            }

        top = scored_domains[0]
        return {
            "domains": scored_domains,
            "primary_domain": top["name"],
            "primary_confidence": top["confidence"],
            "needs_review": top["confidence"] < REVIEW_THRESHOLD,
            "method": method,
        }


classifier = DomainClassifier()
