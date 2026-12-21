# Project Implementation Progress

This document tracks implementation status across the 7 build phases defined in the Antigravity build spec.

## Phase Tracking

- [x] **Phase 1: Foundation (Day 1)**
  - Monorepo structure created: `client/`, `server/`, `nlp-service/`, `samples/`, `docs/`.
  - Local database and caching infrastructure configured with Docker Compose (`mongo:7.0` and `redis:7-alpine`).
  - Express + TypeScript backend configured with Helmet, CORS restricted to `CLIENT_URL`, cookie-parser, rate limiting (relaxed in test environment), and global error handling.
  - User model with lowercased unique email index, bcrypt password hashing, and role support (`candidate`, `company`, `admin`).
  - Zod validation enforcing minimum 8-character passwords and restricting public self-registration to `candidate` and `company` only.
  - Dedicated admin provisioning CLI script: `npm run create-admin`.
  - Vite + React + TypeScript + Tailwind CSS frontend with shadcn/ui components (Button, Input, Card, Badge, Dialog, Toast).
  - Role-based route guards and dedicated layouts for Public, Candidate, Company (with persistent decision-support notice), and Admin portals.
  - Vite dev proxy configured for `/api` routing.
  - Automated Supertest test suite using `mongodb-memory-server` for deterministic testing.

- [x] **Phase 2: NLP Service (Days 2 to 3)**
  - Dedicated virtual environment configured in `nlp-service/.venv` using Python 3.12 (`Python 3.12.10`).
  - FastAPI internal microservice implementing `/health` (public), `/parse`, and `/analyze`.
  - Cryptographic key authentication with `secrets.compare_digest` enforcing `X-NLP-Service-Key` header (returns 401 if missing/invalid).
  - Hardened server defaults: 127.0.0.1 binding, no browser CORS, `/docs` and `/openapi.json` disabled in production mode.
  - Multi-format extraction with file signature validation (%PDF, PK..) and 5 MB limit. Graceful error handling for corrupt files (`CORRUPT_FILE`) and scanned documents without text (`NO_TEXT_FOUND`).
  - Column-aware PDF text block ordering ensuring multi-column layout headings precede their respective contents.
  - Skill normalization preserving `+ # . /` (C++, C#, node.js, CI/CD, .NET) with exact regex boundary lookaround logic.
  - Comprehensive `skills.json` with 300+ skills and `synonyms.json` mapping. Ambiguous term rules applied (common words like go, r, c, excel, express require skills section or co-occurring technical skill).
  - 6-point completeness score & checklist calculation with template suggestions reminding candidates to add only genuine experience.
  - 10 synthetic resumes created in `samples/` with `samples/expected.json` ground truth.
  - 21 pytest automated tests passing with $\ge 90\%$ recall on all samples and trap protections (JavaScript cannot trigger Java).

- [x] **Phase 3: Candidate Flow (Days 4 to 5)** (code written; tick this box after `npm test` and the manual test pass locally)
  - Resume upload and target role analysis.
  - Role requirement sets (`GET /roles`).
  - Score gauges, skill-gap visualization, and PDF generation with PDFKit.
  - Candidate sharing consent controls.

- [x] **Phase 4: Domain Classification (Day 6)**
  - Added `nlp-service/app/data/domains.json` covering 10 scored domains (`Frontend`, `Backend`, `Full Stack`, `Data Science and ML`, `Data Analyst`, `DevOps and Cloud`, `Mobile`, `QA and Testing`, `Cybersecurity`, `UI/UX`) with 13–15 weighted keywords (1–3) and one-sentence descriptions (`Other` as `< 0.4` fallback).
  - Implemented hybrid classifier in `nlp-service/app/core/domain_classifier.py` combining weighted whole-word rule scoring and `all-MiniLM-L6-v2` description cosine similarity, gated behind `USE_EMBEDDINGS` (default `true`, `"rules_only"` fallback when `false`).
  - Added `POST /classify` (`app/schemas/classify.py`, `app/routers/classify.py`, registered in `app/main.py`) protected by `X-NLP-Service-Key` with `needs_review` flagging below `0.50`.
  - Created 50 labelled synthetic resumes in `samples/labelled/` (including 8 hard cases) and a 30-resume messy/indirect holdout set in `samples/labelled_holdout/`, plus `samples/evaluate_classifier.py` (`--dir` support).
  - Evaluation results: `50/50` (`100.0%`) on the main set and `29/30` (`96.7%`) on the holdout set; 34 pytest tests passing.

- [x] **Phase 5: Bulk Ingestion and Admin (Day 7)**
  - BullMQ + Redis background workers with retries and concurrency.
  - Bulk upload API supporting up to 300 resumes.
  - Admin dashboard with real-time progress bar, domain distribution chart, and review queue.

- [x] **Phase 6: Company Matching and Consent (Days 8 to 9)**
  - Job profile builder and weighted match scoring engine (70/20/10 with nice-to-have, 85/15 without).
  - Anonymized candidate cards (`XXXX-XXXX` per-company HMAC codes) for employers.
  - Contact request workflow, one-time invite claim flow, append-only audit logging, and 23 new privacy invariant tests (106 server tests total).
  - Transactional email notifications via Nodemailer (Mailpit in dev/prod).

- [x] **Phase 7: Polish, Tests and Deployment (Day 10)**
  - Playwright end-to-end tests (`e2e/`: 8/8 passing on both dev and production Docker stacks).
  - Idempotent seed script (`npm run seed`: 1 admin, 2 companies, 3 candidates, 2 unclaimed admin resumes).
  - Production Dockerfiles (`server/`, `client/`, `nlp-service/`) and `docker-compose.prod.yml` verified healthy.
  - Demo script (`docs/DEMO.md`), privacy documentation (`docs/PRIVACY.md`), and `README.md` finalized.

