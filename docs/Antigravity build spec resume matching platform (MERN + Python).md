# Antigravity build spec: resume matching platform (MERN + Python)

Nov 21, 2026 · @Samarth

## Mission and agent rules

Build a resume analysis and matching platform from an empty folder: candidates get a resume report for a target role, companies receive domain-specific resumes automatically, and admins bulk-upload hundreds of resumes that are classified by domain. Project name: Resume Analyzer.

The platform has three roles:

- **Candidate**: uploads a resume, picks a target role, gets a coverage report with matched and missing skills, suggestions, history and a PDF download. Controls whether companies may see their profile.
- **Company**: creates job profiles (a saved search), receives matching candidates in an inbox, requests contact.
- **Admin**: bulk-uploads resumes, watches processing, reviews low-confidence classifications, sees domain statistics.

**Rules Antigravity must follow**

1. This is a greenfield project in a new, empty folder. No earlier code exists; do not look for or reuse any older project.
2. Before each phase, show a plan and wait for approval. Build one phase at a time.
3. After each phase, run the tests, show the results, and make a git commit with a clear message.
4. Build only what this document specifies. If something is ambiguous, ask instead of inventing a feature.
5. Use TypeScript for client and server, and typed Python (Pydantic) for the NLP service.
6. Keep secrets in `.env` files, commit only `.env.example`, and never hardcode keys.
7. Never reject a candidate automatically: scores are decision support and a human makes the final call.
8. The consent rules in the API and data model sections are mandatory, not optional.
9. Keep a short `README.md` per service and a `PROGRESS.md` that lists finished phases.

## Tech stack

The stack is MERN plus a Python NLP service, because parsing and classifying hundreds of resumes is easier and more accurate with Python's NLP libraries.

| Layer | Technology | Job |
| --- | --- | --- |
| Frontend | React (Vite) + TypeScript + Tailwind CSS + shadcn/ui | Pages, forms, dashboards |
| Charts and motion | Recharts, Framer Motion | Score gauges, domain charts, transitions |
| Backend API | Node.js + Express + TypeScript | Auth, roles, resumes, job profiles, matches, consent |
| Database | MongoDB with Mongoose | All application data |
| Queue | BullMQ + Redis | Background processing for bulk uploads |
| NLP service | Python + FastAPI + Pydantic | Parse, detect skills, classify domain, score matches |
| NLP libraries | PyMuPDF, python-docx, spaCy, scikit-learn, sentence-transformers | Extraction, tokenization, TF-IDF, embeddings |
| File storage | Local disk in development, Cloudinary for deployment | Resume files |
| Auth | JWT in httpOnly cookies, bcrypt | Login with candidate, company and admin roles |
| Email | Nodemailer (Ethereal in development) | Match alerts and invite links |
| Reports | Server-side PDF generation (PDFKit) | Candidate and recruiter reports |
| Testing | Vitest and Supertest (Node), pytest (Python), Playwright (UI smoke) | Automated checks |

The Python service is internal: only the Node API calls it, and it is never exposed to the browser.

## Project structure

The repository is one monorepo with three services, each runnable on its own.

```text
resume-analyzer/
  README.md
  PROGRESS.md
  docker-compose.yml        # MongoDB + Redis for local development
  client/                   # React + Vite + TypeScript
    src/
      components/           # shared UI (cards, charts, tables, upload zone)
      layouts/              # public, candidate, company, admin layouts
      pages/                # one folder per role
      hooks/  lib/  store/  # API client, auth state, helpers
  server/                   # Node + Express + TypeScript
    src/
      config/               # env, db, redis
      models/               # Mongoose schemas
      routes/  controllers/ # REST endpoints
      services/             # nlpClient, matching, email, pdf, consent
      queues/               # BullMQ producers and workers
      middleware/           # auth, roles, validation, errors, rate limit
      tests/
  nlp-service/              # Python + FastAPI
    app/
      main.py
      routers/              # /parse, /classify, /match, /health
      core/                 # extraction, normalization, skills, scoring
      data/                 # skills.json, domains.json, synonyms.json
      schemas/              # Pydantic models
    tests/
    requirements.txt
  samples/                  # synthetic test resumes (no real personal data)
```

The `data/` JSON files hold the skill dictionary, the domain definitions and the synonym map, so they can be extended without code changes.

## Database models

Seven MongoDB collections hold everything. Personal data lives only in `users` and `resumes`, and the consent flag on a resume decides whether a company can ever see it.

| Collection | Key fields |
| --- | --- |
| `users` | name, email (unique), passwordHash, role (candidate, company, admin), companyName (companies only), createdAt |
| `resumes` | ownerUser (nullable), uploadedBy, fileUrl, fileName, rawText, skills\[\], sections (education, experience, projects), domains\[{name, confidence}\], primaryDomain, status (queued, processing, ready, needs\_review, failed), consent {shareWithCompanies, grantedAt}, inviteToken, createdAt |
| `analyses` | resume, targetRole, coveragePercent, matchedSkills\[\], missingSkills\[\], completenessScore, suggestions\[\], createdAt (candidate history) |
| `jobProfiles` | company, title, domain, mustHaveSkills\[\], niceToHaveSkills\[\], minMatchPercent, experienceLevel, active, createdAt |
| `matches` | resume, jobProfile, score, breakdown {mustHave, niceToHave, semantic}, status (new, viewed, shortlisted, contact\_requested, declined), createdAt |
| `contactRequests` | match, company, candidate, message, status (pending, accepted, declined), respondedAt |
| `auditLogs` | actor, action, targetType, targetId, ip, createdAt |

Rules for the models:

- A resume uploaded by an admin has `ownerUser` empty and `consent.shareWithCompanies` false until the candidate claims it through the invite link.
- Index `resumes.primaryDomain`, `resumes.status`, `matches.jobProfile` and `users.email`.
- A company never receives `rawText`, name, email or phone in match responses until a contact request is accepted.

## Node API

All routes live under `/api`, return JSON, validate input with Zod, and check the user's role in middleware before the controller runs.

| Method and path | Role | Purpose |
| --- | --- | --- |
| `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `GET /auth/me` | public, then any | Account and session |
| `POST /resumes` | candidate | Upload one resume, run analysis for a target role |
| `GET /analyses`, `GET /analyses/:id`, `GET /analyses/:id/pdf` | candidate | History and PDF report |
| `PATCH /resumes/:id/consent` | candidate | Opt in or out of sharing with companies |
| `GET /roles` | any | Role requirement sets for the analysis dropdown |
| `POST /admin/resumes/bulk` | admin | Upload many files, enqueue one job per resume |
| `GET /admin/batches/:id` | admin | Progress: queued, processing, ready, failed |
| `GET /admin/review`, `PATCH /admin/resumes/:id/domain` | admin | Needs-review queue and manual labelling |
| `GET /admin/stats` | admin | Domain distribution and processing totals |
| `POST /job-profiles`, `GET /job-profiles`, `PATCH /job-profiles/:id`, `DELETE /job-profiles/:id` | company | Manage saved searches |
| `GET /matches?jobProfile=` | company | Inbox of anonymized candidate cards |
| `GET /resumes/search` | company | Manual browse of opted-in resumes by domain, skills, score |
| `PATCH /matches/:id` | company | Mark viewed, shortlisted or declined |
| `POST /matches/:id/contact` | company | Request contact |
| `GET /contact-requests`, `PATCH /contact-requests/:id` | candidate | See and answer requests |
| `GET /invite/:token`, `POST /invite/:token/claim` | public | Candidate claims an admin-uploaded resume |
| `GET /health` | public | Liveness check |

Rules the API must enforce:

1. Company responses contain only an anonymized card (domain, top skills, score, experience level) until the candidate accepts a contact request.
2. Only resumes with `consent.shareWithCompanies` true are matched or searchable.
3. Every company view of a profile and every contact reveal writes an `auditLogs` entry.
4. Apply rate limiting on auth and upload routes, set secure headers with Helmet, and limit uploads to PDF, DOCX and TXT up to 5 MB each.
5. Bulk upload accepts up to 300 files per request and returns a batch id immediately.

## Python NLP service

The FastAPI service does all language work and returns plain JSON; it stores nothing and holds no personal data after a request ends.

| Endpoint | Input | Output |
| --- | --- | --- |
| `POST /parse` | resume file | cleaned text, detected skills, sections (education, experience, projects), contact-info flags |
| `POST /classify` | resume text and skills | domains with confidence, primary domain |
| `POST /analyze` | resume text, required skills | matched and missing skills, coverage percent, completeness score, suggestions |
| `POST /match` | resume text and skills, job profile | score and breakdown |
| `GET /health` | none | status and model-loaded flag |

**Extraction and normalization**

- PDF with PyMuPDF using sorted text blocks so two-column resumes read in order; DOCX with python-docx; TXT as UTF-8 with errors ignored.
- A file that cannot be read returns a clear error code, never a crash.
- Normalize by lowercasing and collapsing whitespace while keeping `+ # . /` so C++, C#, node.js and CI/CD survive.

**Skill detection**

- Load `skills.json` (target 300+ skills across languages, frameworks, databases, cloud, data and ML, design, testing and soft skills).
- Match whole words with lookaround regex, not substrings, so "java" never matches inside "javascript".
- Apply `synonyms.json` so "ML" maps to "machine learning", "js" to "javascript", "postgres" to "postgresql", and so on.

**Domain classification**

- `domains.json` defines each domain with weighted keywords and a short prototype description. Start with Frontend, Backend, Full Stack, Data Science and ML, Data Analyst, DevOps and Cloud, Mobile, QA and Testing, Cybersecurity, UI/UX, and Other.
- Rule score: weighted keyword hits per domain, normalized to 0 to 1.
- Embedding score: cosine similarity between the resume text and each domain prototype, using `all-MiniLM-L6-v2` from sentence-transformers.
- Final confidence per domain is 0.5 × rule score + 0.5 × embedding score. Keep every domain at or above 0.4 as a label; the highest is the primary domain.
- If the highest confidence is below 0.5, mark the resume `needs_review` instead of guessing.

**Match score for a job profile**

```latex
score = 100 \times (0.60\,M + 0.15\,N + 0.25\,S)
```

M is the share of must-have skills found, N the share of nice-to-have skills found, and S the cosine similarity between resume and job-profile text, clipped to 0 to 1. Keep the weights in a config file, and if a profile has no nice-to-have skills, split that weight between M and S in proportion.

**Completeness score**

One point each for: contact details present, summary or objective, skills section, education, experience or projects, and at least one link (GitHub, LinkedIn or portfolio). The score is points divided by 6, shown as a percent with the missing items listed.

**Suggestions**

Suggestions are template-based and list missing skills plus missing sections, with wording that tells the candidate to add only skills and experience they genuinely have. An optional LLM explanation, off by default behind `ENABLE_LLM_SUGGESTIONS`, may rephrase the gaps but must never add a skill or qualification the resume does not contain.

## Frontend

The interface must look like a finished SaaS product, with one consistent design system across all three roles.

| Role | Pages |
| --- | --- |
| Public | Landing page (hero, how it works, privacy promise), login, register with role choice, invite-claim page |
| Candidate | Dashboard (latest score gauge, skill-gap chart, history list), new analysis (upload and role picker), report page with PDF download, sharing and consent settings, contact requests inbox |
| Company | Dashboard (active profiles, new matches count), job profile builder, matched inbox with filters and sorting, anonymized candidate card view, shortlist, contact request tracker |
| Admin | Bulk upload with live progress bar, domain distribution chart, needs-review queue with one-click relabel, processing failures list, audit log viewer |

**Design requirements**

- Tailwind with shadcn/ui components, one accent colour, a neutral grey scale, and consistent spacing and radius.
- Light and dark mode, switchable and remembered.
- Responsive from 360 px phones to wide desktops; tables collapse into cards on small screens.
- Loading skeletons, empty states with a clear next action, and toast messages for success and errors.
- Recharts for the score gauge, skill-gap bars and domain pie or bar charts; Framer Motion only for subtle page and card transitions.
- Accessible by default: labels on every input, visible focus rings, sufficient contrast, keyboard-friendly dialogs.
- A persistent notice on company screens that scores are decision support and need human review.
- Role-based route guards, so a candidate can never open a company or admin page.

## Build roadmap

The build takes ten days in seven phases, and each phase ends with a gate that must pass before the next one begins.

&#91;embedded content: 10-day build roadmap · 7 phases, 7 gates\]

Phases 1 to 3 build the core candidate experience, phases 4 and 5 add classification and bulk intake, and phases 6 and 7 deliver the company routing feature and finish the project.

## Phase prompts

Attach this document to the Antigravity chat, paste one prompt at a time, review the plan it proposes, and approve it before it builds. Do not start the next phase until the gate of the current one passes.

**Phase 1: Foundation (day 1)**

```text
Read the attached build spec. Phase 1: Foundation.
In the current empty folder create the monorepo "resume-analyzer" with client/, server/, nlp-service/ and samples/ as in the Project structure section. Add docker-compose.yml for MongoDB and Redis.
Server: Express + TypeScript, env config, MongoDB connection, users model, auth routes (register, login, logout, me) with bcrypt and JWT in httpOnly cookies, role middleware, Zod validation, Helmet, rate limiting, error handler, GET /api/health.
Client: Vite + React + TypeScript + Tailwind + shadcn/ui, router with role-based route guards, layouts for public, candidate, company and admin, login and register pages, light and dark theme.
Tests: Supertest tests for register, login and role guards.
Done when all three roles can register and log in, guarded routes work and tests pass.
Show the plan first, then build, run the tests and commit.
```

**Phase 2: NLP service (days 2 to 3)**

```text
Phase 2: NLP service. In nlp-service build the FastAPI app described in the Python NLP service section with /health, /parse and /analyze.
Implement extraction (PyMuPDF with sorted blocks, python-docx, txt), normalization, skills.json with 300+ skills, synonyms.json, whole-word lookaround matching, section detection, the completeness score and template suggestions.
Add 10 synthetic resumes to samples/ (mixed case, a two-column PDF, DOCX and TXT, no real personal data).
pytest must cover: case-insensitive matching, java versus javascript, c++ and c#, synonyms, a corrupt file returning an error code, and the completeness score.
Done when pytest passes and /parse works on every sample file.
Show the plan first.
```

**Phase 3: Candidate flow (days 4 to 5)**

```text
Phase 3: Candidate flow.
Server: nlpClient service, resumes and analyses models, GET /roles backed by a JSON file with requirement sets for Python Developer Intern, Frontend Developer, Backend Developer, Data Analyst, DevOps Engineer and Full Stack Developer, POST /resumes, GET /analyses, GET /analyses/:id, a PDF report endpoint with PDFKit, and PATCH /resumes/:id/consent (default false).
Client: candidate dashboard, new analysis page with drag-and-drop upload and role picker, report page with score gauge, matched and missing skills, completeness checklist, suggestions, history list and PDF download, and the consent toggle.
Done when a candidate can upload a resume and download the PDF report end to end, with tests added.
Show the plan first.
```

**Phase 4: Domain classification (day 6)**

```text
Phase 4: Domain classification.
In nlp-service add domains.json and /classify exactly as in the spec: rule score, embeddings with all-MiniLM-L6-v2 loaded once at startup, final confidence 0.5 rule + 0.5 embedding, labels at or above 0.4, needs_review below 0.5.
Create samples/labelled/ with 50 synthetic resumes across the domains plus labels.csv, and a script that prints accuracy and a confusion table.
Wire the server so a resume's domains, primaryDomain and status are saved after parsing.
Done when the script reports at least 80% primary-domain accuracy (tune domains.json if lower) and low-confidence resumes get status needs_review.
Show the plan first.
```

**Phase 5: Bulk ingestion and admin (day 7)**

```text
Phase 5: Bulk ingestion and admin.
Add a BullMQ + Redis worker with concurrency 4, retries with backoff and a failed state that stores the reason.
Routes: POST /admin/resumes/bulk (up to 300 files, returns a batch id), GET /admin/batches/:id, GET /admin/review, PATCH /admin/resumes/:id/domain, GET /admin/stats.
Admin-uploaded resumes get an inviteToken, no owner and consent false.
Client admin pages: bulk upload with a live progress bar (polling), domain distribution chart, needs-review queue with relabel, failures list.
Done when 200 sample resumes upload and every one ends as ready, needs_review or failed with a visible reason, and the dashboard shows the counts.
Show the plan first.
```

**Phase 6: Company matching and consent (days 8 to 9)**

```text
Phase 6: Company matching and consent.
Implement jobProfiles, matches, contactRequests and auditLogs with the routes in the Node API section, and add /match to the NLP service using the score formula in the spec.
The match engine runs when a resume becomes ready (against every active job profile) and when a job profile is created or edited (backfill against all consented resumes). Only consented resumes are ever matched.
Company responses contain anonymized cards only; contact details are revealed only after the candidate accepts a contact request.
Add the invite and claim flow, Nodemailer emails (Ethereal in development) for new matches and invites, and audit logging.
Client: job profile builder, inbox with filters and sorting, anonymized card view, contact request tracker, and the candidate page for answering requests.
Done when a new consented resume reaches the right company inbox within seconds, a non-consented resume never appears, and an accepted request reveals contact details.
Show the plan first.
```

**Phase 7: Polish, tests and deployment (day 10)**

```text
Phase 7: Polish, tests and deployment.
Review every page for loading, empty and error states, mobile layout and dark mode.
Add Playwright smoke tests for the candidate, admin and company flows.
Write a seed script that creates 1 admin, 3 company accounts with job profiles, and loads the sample resumes.
Add Dockerfiles for the three services and a docker compose setup that starts everything with one command.
Write a deployment guide, update all README files, write a 5-minute demo script and a list of known limitations.
Done when all tests pass, the seed and demo script run cleanly, and the app runs with one command or is deployed.
Show the plan first.
```

## Testing, security and definition of done

The project is finished when every item in the checklist below is ticked and the automated tests pass in all three services.

**Environment variables**

| Service | Variables |
| --- | --- |
| `server` | `PORT`, `MONGODB_URI`, `REDIS_URL`, `JWT_SECRET`, `CLIENT_URL`, `NLP_SERVICE_URL`, `NLP_SERVICE_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `UPLOAD_DIR` or `CLOUDINARY_URL` |
| `nlp-service` | `NLP_SERVICE_KEY`, `USE_EMBEDDINGS` (true by default), `ENABLE_LLM_SUGGESTIONS` (false by default), `GEMINI_API_KEY` (only if suggestions are enabled) |
| `client` | `VITE_API_URL` |

Commit an `.env.example` for each service and never commit a real `.env`. The Node API sends `NLP_SERVICE_KEY` in a header and the Python service rejects requests without it.

**Security checklist**

- Passwords hashed with bcrypt, JWT in httpOnly and SameSite cookies, role checked on every protected route.
- Input validated with Zod on the server and Pydantic in the NLP service.
- File type, size and count limits enforced; uploaded file names never used as paths.
- Rate limiting on login, register and upload routes; Helmet and CORS limited to `CLIENT_URL`.
- Anonymized company responses verified by a test that fails if name, email, phone or raw text appears.
- Candidates can delete their resume and account, which removes the file, text, matches and requests.
- Only synthetic resumes in `samples/`; no real personal data in the repository.

**Deployment notes**

- Suggested hosting: the client on Vercel or Netlify, the server and NLP service on Render, Railway or any Docker host, MongoDB Atlas for the database, and a managed Redis such as Upstash.
- The embedding model plus PyTorch needs about 1 GB of memory, so a 512 MB free instance may not fit it. If memory is short, set `USE_EMBEDDINGS=false` to run the rule-based classifier alone, or run the NLP service on your own machine for the demo.
- Free tiers can sleep when idle; open the app a few minutes before a demo.

**Definition of done**

- [ ] Pytest, Vitest and Supertest suites pass, and the Playwright smoke tests pass
- [ ] A candidate can upload a resume, see the report and download the PDF
- [ ] 200 sample resumes bulk-upload, classify and end in a visible status
- [ ] Classification reaches at least 80% primary-domain accuracy on the 50 labelled samples
- [ ] A new consented resume appears in the correct company inbox; a non-consented one never does
- [ ] Company views show anonymized cards, and details appear only after the candidate accepts
- [ ] The seed script and the 5-minute demo script run cleanly
- [ ] The README files explain setup, architecture and known limitations
- [ ] The app runs with one docker compose command or is deployed
