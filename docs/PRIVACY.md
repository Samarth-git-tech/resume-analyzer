# Privacy design

Resume Analyzer handles personal data, so privacy is enforced on the **server**, not only in the interface. Calling the API directly cannot bypass these rules, and each rule has an automated test.

## Rules and how they are enforced

| Rule | Enforcement |
|---|---|
| Resumes are private by default | A new or claimed resume starts with consent OFF. |
| Only consenting resumes are matched | The match query requires consent ON and a resume that has an owner. Unclaimed admin uploads never appear. |
| Companies see no identity | A match card has only a code, domain, skills and score: no name, e-mail, file name or resume id. |
| A different code for each company | `code = HMAC(secret, companyId + resumeId)`, so two companies cannot tell that they are looking at the same person. |
| Contact only after acceptance | The contact is not copied into the request. It is read from the user record only when the request is `accepted`, and the reveal is logged. |
| A request is answered once | One atomic update changes `pending` to `accepted` or `declined` only for the addressed candidate. |
| Withdrawing consent is immediate | The resume leaves all matches and pending requests are cancelled. |
| Invite links are single use | The link token is stored only as a SHA-256 hash, expires after 30 days, and is consumed by one atomic update. Every failure returns the same error. |
| Fair use | Contact requests are limited to 20 per company per 24 hours (counted in the database). Login, upload and analysis calls are rate limited. |
| No personal data in logs | The audit log is append-only and stores ids, action names and counts only. |

## Data stored

| Data | Where | Notes |
|---|---|---|
| Account (name, e-mail, password hash, role) | `users` | Passwords are bcrypt hashes. |
| Resume file and extracted text, skills, domain | `resumes`, upload folder | Visible only to the owner, and to admins for review. |
| Analysis reports | `analyses` | Visible only to the owner. |
| Job profiles | `jobprofiles` | Created by companies. |
| Contact requests (message, status) | `contactrequests` | No contact details copied. |
| Audit entries | `auditlogs` | No resume text, messages or e-mail addresses. |

## Sessions and transport

Login uses a signed token in an `httpOnly` cookie, which browser scripts cannot read. In production the cookie is `Secure`; run the site behind HTTPS. Inputs are validated with zod, uploads are checked by content type and size (5 MB), and secure HTTP headers are set with Helmet.

## Decision support, not decision making

Scores explain themselves (matched and missing skills, the 70/20/10 weights). The system never rejects or hires anyone; it ranks and advises, and people decide.

## Limitations and next steps

- Add HTTPS termination, centralised logging and encrypted backups before any real deployment.
- Move uploaded files to encrypted object storage.
- Add a way for candidates to export or delete all their data in one step.
- Review the matching rules for bias before using real candidate data.
