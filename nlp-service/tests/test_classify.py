"""Tests for POST /classify endpoint and hybrid/rules-only domain classifier."""


def test_classify_requires_auth(client):
    res_no_key = client.post("/classify", json={"text": "Python FastAPI", "skills": ["python"]})
    assert res_no_key.status_code == 401

    res_bad_key = client.post(
        "/classify",
        json={"text": "Python FastAPI", "skills": ["python"]},
        headers={"X-NLP-Service-Key": "invalid_wrong_secret_key_1234567890"},
    )
    assert res_bad_key.status_code == 401


def test_classify_clear_backend_resume(client, auth_headers):
    payload = {
        "text": (
            "Senior Backend Engineer\n"
            "Summary: Experienced in building scalable REST API microservices and SQL databases.\n"
            "Skills: Java, Spring Boot, Python, FastAPI, PostgreSQL, Redis, Kafka, REST API, Microservices, SQL\n"
            "Experience: Designed distributed backend services and PostgreSQL schemas."
        ),
        "skills": ["java", "spring boot", "postgresql", "redis", "rest api", "microservices"],
    }
    res = client.post("/classify", json=payload, headers=auth_headers)
    assert res.status_code == 200
    data = res.json()
    assert data["primary_domain"] == "Backend"
    assert data["primary_confidence"] >= 0.5
    assert data["needs_review"] is False
    assert data["method"] == "hybrid"
    assert len(data["domains"]) >= 1
    assert data["domains"][0]["name"] == "Backend"


def test_classify_clear_data_science_resume(client, auth_headers):
    payload = {
        "text": (
            "Machine Learning Engineer\n"
            "Summary: Built deep learning NLP and predictive modeling pipelines in Python.\n"
            "Skills: Python, Machine Learning, Deep Learning, PyTorch, TensorFlow, Scikit-Learn, Pandas, NumPy, NLP\n"
            "Experience: Trained transformer models and deployed ML pipelines."
        ),
        "skills": ["python", "machine learning", "deep learning", "pytorch", "scikit-learn", "pandas", "numpy"],
    }
    res = client.post("/classify", json=payload, headers=auth_headers)
    assert res.status_code == 200
    data = res.json()
    assert data["primary_domain"] == "Data Science and ML"
    assert data["primary_confidence"] >= 0.5
    assert data["needs_review"] is False
    assert data["method"] == "hybrid"


def test_classify_empty_and_whitespace_text(client, auth_headers):
    for blank in ("", "   \n\t  "):
        res = client.post("/classify", json={"text": blank, "skills": []}, headers=auth_headers)
        assert res.status_code == 200
        data = res.json()
        assert data["domains"] == []
        assert data["primary_domain"] == "Other"
        assert data["primary_confidence"] == 0.0
        assert data["needs_review"] is True


def test_classify_use_embeddings_false_rules_only(client, auth_headers, monkeypatch):
    monkeypatch.setenv("USE_EMBEDDINGS", "false")
    payload = {
        "text": (
            "Backend Developer\n"
            "Skills: Python, FastAPI, Django, PostgreSQL, Redis, SQL, REST API, Microservices, API Design"
        ),
        "skills": ["python", "fastapi", "postgresql", "redis", "rest api", "microservices"],
    }
    res = client.post("/classify", json=payload, headers=auth_headers)
    assert res.status_code == 200
    data = res.json()
    assert data["method"] == "rules_only"
    assert data["primary_domain"] == "Backend"
    assert len(data["domains"]) >= 1
    for domain in data["domains"]:
        assert domain["embedding_score"] == 0.0
        assert domain["confidence"] == domain["rule_score"]


def test_classify_domains_filtered_and_sorted(client, auth_headers):
    payload = {
        "text": (
            "Software Engineer\n"
            "Skills: React, TypeScript, JavaScript, HTML5, CSS3, Node.js, Express, PostgreSQL, REST API"
        ),
        "skills": ["react", "typescript", "javascript", "node.js", "express", "postgresql"],
    }
    res = client.post("/classify", json=payload, headers=auth_headers)
    assert res.status_code == 200
    data = res.json()
    confidences = [d["confidence"] for d in data["domains"]]
    assert all(c >= 0.4 for c in confidences)
    assert confidences == sorted(confidences, reverse=True)
    if data["domains"]:
        assert data["primary_domain"] == data["domains"][0]["name"]
        assert data["primary_confidence"] == data["domains"][0]["confidence"]
        assert data["needs_review"] is (data["primary_confidence"] < 0.5)
