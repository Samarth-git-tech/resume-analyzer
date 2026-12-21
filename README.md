# Resume Analyzer

Resume Analyzer is an NLP-based decision support platform designed for resume matching, candidate gap analysis, and automated domain classification. Scores and recommendations serve as decision support to assist recruiters and candidates, ensuring final hiring decisions remain human-driven.

## Architecture

The platform is structured as a monorepo containing three core services:

- **`client/`**: React (Vite) + TypeScript + Tailwind CSS + shadcn/ui frontend offering distinct portals and role-based workflows for Candidates, Companies, and Administrators.
- **`server/`**: Node.js + Express + TypeScript backend providing authentication with JWT in `httpOnly` cookies, role authorization, Zod validation, rate limiting, and business domain models.
- **`nlp-service/`**: Python FastAPI microservice (configured in Phase 2) handling text extraction, dictionary skill parsing, and hybrid rule/embedding domain classification.

## Services & Ports

- **Frontend Client**: `http://localhost:5173`
- **Backend API**: `http://localhost:5000`
- **MongoDB**: `localhost:27017`
- **Redis**: `localhost:6379`

## Getting Started

### Prerequisites

- Node.js 20 LTS or higher (`node -v`)
- Docker Desktop with Docker Compose (`docker compose version`)
- Git

### 1. Start Local Infrastructure (MongoDB & Redis)

Start the local database and queue containers using Docker Compose:

```bash
docker compose up -d
```

Verify that both containers are running and healthy:

```bash
docker compose ps
```

### 2. Configure and Run Backend

```bash
cd server
npm install
cp .env.example .env
```

Create the initial administrator account (uses `ADMIN_EMAIL` and `ADMIN_PASSWORD` from `.env`):

```bash
npm run create-admin
```

Run automated server tests:

```bash
npm test
```

Start the backend in development mode:

```bash
npm run dev
```

### 3. Configure and Run Frontend

In a separate terminal:

```bash
cd client
npm install
cp .env.example .env
npm run dev
```

### 2. Start the NLP Service (Python)

The backend needs this service to read resumes. Use Python 3.12.

```powershell
cd nlp-service
python -m venv .venv                 # first time only
.\.venv\Scripts\activate             # Windows (Linux/macOS: source .venv/bin/activate)
pip install -r requirements.txt      # first time only
copy .env.example .env               # first time only, then edit .env (see below)
uvicorn app.main:app --host 127.0.0.1 --port 8001 --reload
```

In `nlp-service/.env`, set `NLP_SERVICE_KEY` to a random string of at least 32 characters and `PORT=8001`. Put the **same key** in `server/.env` as `NLP_SERVICE_KEY`, because the backend sends it to the service with every request. Check that it is running at http://127.0.0.1:8001/health. In development, API docs are at http://127.0.0.1:8001/docs. Run the NLP tests with `pytest`.



Open `http://localhost:5173` in your browser.

## Services & Ports

| Service | URL / address |
|---|---|
| Frontend client | http://localhost:5173 |
| Backend API | http://localhost:5000 |
| NLP service | http://127.0.0.1:8001 |
| **Mailpit (test inbox)** | **http://localhost:8025** |
| Mailpit SMTP | localhost:1025 |
| MongoDB | localhost:27017 |
| Redis | localhost:6379 |

## Security and Privacy Principles

- **Decision Support**: Automated scores provide structured guidance and never automatically reject candidates.
- **Privacy by Default**: Company match lists only display anonymized candidate cards. Personal identifying details are only revealed when a candidate accepts a contact request.
- **Consent Enforcement**: Only resumes with explicit sharing consent (`consent.shareWithCompanies = true`) are visible to employers.
- **Environment Isolation**: Secrets are kept exclusively in local `.env` files; only `.env.example` templates are tracked in git.

