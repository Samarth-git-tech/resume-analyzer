# Resume Analyzer - NLP Microservice

Internal Python FastAPI service responsible for parsing resumes, detecting skills, analyzing completeness, and computing matching scores.

## Security Notice
- Internal service only. Binds to `127.0.0.1` by default. No browser CORS enabled.
- Requires `X-NLP-Service-Key` header on all protected endpoints (`/parse`, `/analyze`).
- Disables `/docs` and `/openapi.json` when `ENV=production`.

## Setup and Run

Activate the Python 3.12 virtual environment:
```bash
# Windows
.\.venv\Scripts\activate
```

Install dependencies:
```bash
pip install -r requirements.txt
```

Start the service in development mode:
```bash
uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload
```

Run tests:
```bash
pytest
```

## Interactive Documentation (Development Only)
When running with `ENV=development`, open `http://127.0.0.1:8000/docs` in your browser.
To authorize requests in Swagger UI:
1. Click the **Authorize** button at the top right.
2. Enter your `NLP_SERVICE_KEY` in the `X-NLP-Service-Key` header input.
3. Test `/parse` by uploading any supported resume file (PDF, DOCX, TXT up to 5 MB).

