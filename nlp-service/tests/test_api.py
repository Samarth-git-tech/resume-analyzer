import os
import json
import pytest

def test_health_check_public(client):
    res = client.get("/health")
    assert res.status_code == 200
    data = res.json()
    assert data["status"] == "ok"
    assert data["service"] == "nlp-service"
    assert data["model_loaded"] is True

def test_auth_header_protection(client):
    # Missing key header -> 401
    res_no_key = client.post("/parse", files={"file": ("test.txt", b"Test", "text/plain")})
    assert res_no_key.status_code == 401

    res_analyze_no_key = client.post("/analyze", json={"text": "test", "required_skills": []})
    assert res_analyze_no_key.status_code == 401

    # Invalid key header -> 401
    bad_headers = {"X-NLP-Service-Key": "invalid_wrong_secret_key_1234567890"}
    res_bad_key = client.post("/analyze", json={"text": "test", "required_skills": []}, headers=bad_headers)
    assert res_bad_key.status_code == 401

def test_analyze_endpoint_with_synonyms(client, auth_headers):
    payload = {
        "text": """
        John Doe
        john@example.com | 555-010-0000 | https://github.com/johndoe
        Summary: Full stack developer.
        Skills: React, Node.js, Python, PostgreSQL, Docker
        Experience: 3 years building web apps.
        Education: B.S. in CS.
        """,
        # Provide mixed-case and synonym terms: "ML", "K8s", "Postgres", "JS"
        "required_skills": ["React", "Node.js", "ML", "Postgres", "K8s"]
    }
    res = client.post("/analyze", json=payload, headers=auth_headers)
    assert res.status_code == 200
    data = res.json()

    # Normalized required skills should be: react, node.js, machine learning, postgresql, kubernetes
    assert "react" in data["matched_skills"]
    assert "node.js" in data["matched_skills"]
    assert "postgresql" in data["matched_skills"]
    assert "machine learning" in data["missing_skills"]
    assert "kubernetes" in data["missing_skills"]
    assert data["coverage_percent"] == 60.0  # 3 matched out of 5
    assert data["completeness_score"] == 100.0
    assert len(data["suggestions"]) > 0
    # Verify suggestion reminder
    assert any("Only add skills and experience you genuinely have" in s for s in data["suggestions"])

def test_parse_synthetic_resumes_recall_and_traps(client, auth_headers, samples_dir):
    """
    Parses every synthetic resume generated in samples/,
    verifying >= 90% recall against samples/expected.json,
    and verifying corrupt file handling.
    """
    expected_path = os.path.join(samples_dir, "expected.json")
    with open(expected_path, "r", encoding="utf-8") as f:
        expected_data = json.load(f)

    for filename, expected_skills in expected_data.items():
        file_path = os.path.join(samples_dir, filename)
        assert os.path.exists(file_path), f"Sample file {filename} missing"

        with open(file_path, "rb") as f:
            file_bytes = f.read()

        # Parse file through /parse API
        res = client.post(
            "/parse",
            files={"file": (filename, file_bytes)},
            headers=auth_headers
        )
        assert res.status_code == 200, f"Failed to parse {filename}: {res.text}"
        data = res.json()
        detected = set(data["detected_skills"])

        # Check recall
        expected_set = set(expected_skills)
        matched = expected_set.intersection(detected)
        recall = len(matched) / len(expected_set)

        assert recall >= 0.90, f"Recall on {filename} was {recall:.2%} (expected >= 90%). Missing: {expected_set - detected}"

        # Additional Trap Check:
        # On resume_09_ambiguous_and_edge.txt, 'javascript' is mentioned, but standalone 'java' appears in '(Java)'.
        # On resume_01_frontend.pdf, 'javascript' is mentioned, verify 'java' is NOT detected
        if filename == "resume_01_frontend.pdf":
            assert "java" not in detected, "Trap failed: 'java' was erroneously detected on frontend resume"

def test_parse_corrupt_file_graceful_handling(client, auth_headers, samples_dir):
    corrupt_path = os.path.join(samples_dir, "resume_10_corrupt_file.pdf")
    with open(corrupt_path, "rb") as f:
        file_bytes = f.read()

    res = client.post(
        "/parse",
        files={"file": ("resume_10_corrupt_file.pdf", file_bytes)},
        headers=auth_headers
    )
    assert res.status_code == 422
    data = res.json()
    assert data["error"] == "CORRUPT_FILE"
    assert "detail" in data

