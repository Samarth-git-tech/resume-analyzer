"""Evaluate the hybrid domain classifier on a labelled resume directory."""
import argparse
import csv
import os
import sys
from collections import defaultdict

ROOT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
NLP_SERVICE_DIR = os.path.join(ROOT_DIR, "nlp-service")
DEFAULT_LABELLED_DIR = os.path.join(os.path.dirname(__file__), "labelled")

if NLP_SERVICE_DIR not in sys.path:
    sys.path.insert(0, NLP_SERVICE_DIR)

from app.core.domain_classifier import classifier, is_embeddings_enabled  # noqa: E402
from app.core.normalizer import normalize_text  # noqa: E402
from app.core.section_detector import detect_sections  # noqa: E402
from app.core.skill_detector import detector  # noqa: E402

ALL_DOMAINS = [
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
    "Other",
]

SHORT_LABELS = {
    "Frontend": "FE",
    "Backend": "BE",
    "Full Stack": "FS",
    "Data Science and ML": "DSML",
    "Data Analyst": "DA",
    "DevOps and Cloud": "DevOps",
    "Mobile": "Mob",
    "QA and Testing": "QA",
    "Cybersecurity": "Sec",
    "UI/UX": "UIUX",
    "Other": "Other",
}


def top_three_raw_scores(text: str, skills: list[str]) -> list[dict]:
    """Computes raw confidence, rule_score, and embedding_score for all domains."""
    use_emb = is_embeddings_enabled()
    rule_scores = classifier._compute_rule_scores(text, skills)
    emb_scores = (
        classifier._compute_embedding_scores(text)
        if use_emb
        else {name: 0.0 for name in classifier.domains}
    )
    ranked = []
    for name in classifier.domains:
        r = rule_scores.get(name, 0.0)
        e = emb_scores.get(name, 0.0)
        conf = round((0.5 * r + 0.5 * e) if use_emb else r, 2)
        ranked.append(
            {
                "name": name,
                "confidence": conf,
                "rule_score": round(r, 2),
                "embedding_score": round(e, 2),
            }
        )
    ranked.sort(key=lambda d: (-d["confidence"], -d["rule_score"], d["name"]))
    return ranked[:3]


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Evaluate domain classifier against a folder with labels.csv."
    )
    parser.add_argument(
        "--dir",
        default=DEFAULT_LABELLED_DIR,
        help="Path to directory containing .txt resumes and labels.csv (default: samples/labelled)",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    labelled_dir = os.path.abspath(args.dir)
    labels_csv = os.path.join(labelled_dir, "labels.csv")

    with open(labels_csv, "r", encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))

    total = len(rows)
    correct = 0
    hard_total = 0
    hard_correct = 0
    regular_total = 0
    regular_correct = 0

    confusion: dict[str, dict[str, int]] = defaultdict(lambda: defaultdict(int))
    wrong_cases = []
    domain_list_lengths = []
    resumes_with_extra_wrong_domain = 0

    for row in rows:
        filename = row["file"]
        expected = row["domain"]
        filepath = os.path.join(labelled_dir, filename)

        with open(filepath, "r", encoding="utf-8") as rf:
            raw_text = rf.read()

        cleaned = normalize_text(raw_text)
        sections = detect_sections(cleaned).get("sections", {})
        skills = detector.detect_skills(
            cleaned, skills_section_text=sections.get("skills", "")
        )

        result = classifier.classify(cleaned, skills)
        predicted = result["primary_domain"]
        domain_names_returned = [d["name"] for d in result["domains"]]
        domain_list_lengths.append(len(domain_names_returned))

        if any(name != expected for name in domain_names_returned):
            resumes_with_extra_wrong_domain += 1

        confusion[expected][predicted] += 1
        is_hard = "_hard_" in filename

        if predicted == expected:
            correct += 1
            if is_hard:
                hard_correct += 1
            else:
                regular_correct += 1
        else:
            wrong_cases.append(
                {
                    "file": filename,
                    "expected": expected,
                    "predicted": predicted,
                    "primary_confidence": result["primary_confidence"],
                    "top3": top_three_raw_scores(cleaned, skills),
                }
            )

        if is_hard:
            hard_total += 1
        else:
            regular_total += 1

    acc = (correct / total * 100.0) if total else 0.0
    avg_domains = (sum(domain_list_lengths) / total) if total else 0.0

    print("=" * 80)
    print(f"DOMAIN CLASSIFIER EVALUATION ({labelled_dir})")
    print("=" * 80)
    print(f"Overall primary-domain accuracy : {correct}/{total} ({acc:.1f}%)")
    if hard_total > 0:
        hard_acc = hard_correct / hard_total * 100.0
        reg_acc = (regular_correct / regular_total * 100.0) if regular_total else 0.0
        print(f"Hard cases accuracy ({hard_total} files)   : {hard_correct}/{hard_total} ({hard_acc:.1f}%)")
        print(f"Regular cases accuracy ({regular_total} files): {regular_correct}/{regular_total} ({reg_acc:.1f}%)")
    print(f"Avg domains in list (>= 0.4)    : {avg_domains:.2f}")
    print(
        f"Resumes with >=1 wrong domain in domains list: "
        f"{resumes_with_extra_wrong_domain}/{total}"
    )

    print("\nCONFUSION TABLE (rows = expected, cols = predicted)")
    header = f"{'Expected':20s} | " + " ".join(f"{SHORT_LABELS[d]:>6s}" for d in ALL_DOMAINS)
    print(header)
    print("-" * len(header))
    for exp in ALL_DOMAINS:
        row_counts = " ".join(f"{confusion[exp][pred]:6d}" for pred in ALL_DOMAINS)
        print(f"{exp:20s} | {row_counts}")

    print(f"\nWRONG PREDICTIONS ({len(wrong_cases)})")
    if not wrong_cases:
        print("None! 100% accuracy.")
    for item in wrong_cases:
        print(
            f"- {item['file']} | expected={item['expected']} | "
            f"predicted={item['predicted']} ({item['primary_confidence']:.2f})"
        )
        for idx, d in enumerate(item["top3"], start=1):
            print(
                f"    #{idx} {d['name']:20s} conf={d['confidence']:.2f} "
                f"(rule={d['rule_score']:.2f}, emb={d['embedding_score']:.2f})"
            )

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
