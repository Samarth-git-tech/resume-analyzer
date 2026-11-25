# Resume Analyzer - NLP Microservice

Internal Python FastAPI service responsible for parsing resumes, detecting skills, analyzing completeness, computing matching scores, and classifying resume domains.

## Security Notice
- Internal service only. Binds to `127.0.0.1` by default. No browser CORS enabled.
- Requires `X-NLP-Service-Key` header on all protected endpoints (`/parse`, `/analyze`, `/classify`).
- Disables `/docs` and `/openapi.json` when `ENV=production`.

## Setup and Run

Activate the Python 3.12 virtual environment:
```bash
# Windows
.\.venv\Scripts\activate
```

Install dependencies (includes `sentence-transformers` for domain embeddings):
```bash
pip install -r requirements.txt
```

Start the service in development mode (port `8001` avoids conflicts with other local containers):
```bash
uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```

### Environment Variables
Configure these in `nlp-service/.env` (see `.env.example`):
- `NLP_SERVICE_KEY`: Internal shared secret (at least 32 characters).
- `ENV`: `development` or `production`.
- `HOST` / `PORT`: Default bind host (`127.0.0.1`) and port (`8000` in `.env.example`, or pass `--port 8001` to uvicorn).
- `USE_EMBEDDINGS`: `true` (default) uses hybrid scoring (50% keyword rule score + 50% `all-MiniLM-L6-v2` cosine similarity, `method: "hybrid"`). Set to `false` to skip loading the embedding model and use rule scoring only (`method: "rules_only"`, `embedding_score: 0.0`).

## Endpoints

### `POST /classify`
Classifies resume text and extracted skills into up to 10 technical domains (with `"Other"` fallback when no domain reaches `0.40` confidence).

Request body:
```json
{
  "text": "cleaned resume text",
  "skills": ["python", "sql"]
}
```

Response (`200 OK`):
```json
{
  "domains": [
    { "name": "Backend", "confidence": 0.71, "rule_score": 0.80, "embedding_score": 0.62 }
  ],
  "primary_domain": "Backend",
  "primary_confidence": 0.71,
  "needs_review": false,
  "method": "hybrid"
}
```
- Returns `401` if `X-NLP-Service-Key` is missing or invalid.
- `needs_review` is `true` when `primary_confidence < 0.50` or when no domain reaches `0.40` (`domains: []`, `primary_domain: "Other"`).

## Tests and Evaluation

Run the full unit and API test suite from `nlp-service/`:
```bash
pytest
```

Run domain classification evaluation from the repo root:
```bash
# Main 50-resume labelled set (default: samples/labelled)
python samples/evaluate_classifier.py

# Independent 30-resume holdout set (messy formatting, sentence-embedded skills, synonyms, tech-adjacent Other)
python samples/evaluate_classifier.py --dir samples/labelled_holdout
```

> **Evaluation note:** The main 50-resume set (`samples/labelled/`, 100.0% accuracy) was authored alongside `domains.json`, so it represents an optimistic upper bound. The 30-resume holdout set (`samples/labelled_holdout/`, 96.7% accuracy) uses varied formatting, fewer explicit skill lists, synonyms/abbreviations, and tech-adjacent non-engineering roles, making it the more realistic indicator of classifier performance.

## Interactive Documentation (Development Only)
When running with `ENV=development`, open `http://127.0.0.1:8001/docs` in your browser.
To authorize requests in Swagger UI:
1. Click the **Authorize** button at the top right.
2. Enter your `NLP_SERVICE_KEY` in the `X-NLP-Service-Key` header input.
3. Test `/parse`, `/analyze`, or `/classify`.
