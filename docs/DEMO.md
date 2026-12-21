# Demo script (about 10 minutes)

Preparation (once, before the demo):

1. Start everything: `docker compose up -d`, then the NLP service, server and client (see the README).
2. Choose **one** of these:
   - **Clean start for a live demo:** empty the resumes so only what you upload shows up.
     ```powershell
     docker exec -it resume_analyzer_mongodb mongosh resume_analyzer --eval "db.resumes.deleteMany({}); db.analyses.deleteMany({}); db.batches.deleteMany({}); db.contactrequests.deleteMany({})"
     docker exec -it resume_analyzer_redis redis-cli FLUSHALL
     ```
     Pre-register one company and one candidate, and create one job profile in advance.
   - **Ready-made data:** `cd server && npm run seed` (password `Demo@12345`).
3. Open Mailpit (http://localhost:8025) in a second tab.

## Part 1: Admin loads resumes (placement-cell story)

1. Log in as the **admin**. Open **Bulk upload** and choose 3 or 4 files from `samples/` (for example `resume_01_frontend.pdf`, `resume_03_fullstack.docx`, `resume_05_devops.txt`).
2. Show the batch page: live progress, parsed resumes, domains.
3. Open the **Review** queue: low-confidence resumes wait for a human. Correct one domain with one click.
4. Open **Resumes**, create an **invite link** for one resume and copy it (it is shown once).

> Say: these resumes have no owner. Companies cannot see them yet.

## Part 2: Candidate claims and consents

1. In a private window, log in as a **candidate** and open the invite link. Show the success message: "Sharing with companies is OFF by default".
2. On the dashboard, show **Your resumes**. Click **Analyze**, choose a role, and show coverage, missing skills, suggestions, detected domain and the PDF download.
3. Click **Share with companies** (or the toggle on the report page).

> Say: nothing was visible to companies until this click.

## Part 3: Company finds candidates

1. Log in as a **company** and open a job whose domain and skills fit the resume (for example Backend with `java`, `rest api`, `docker`).
2. Open **Matches**: show the anonymous card (code, domain, skills, score) and the score explanation. There is no name or e-mail.
3. Send a **contact request** with a short message.
4. Show the e-mail in **Mailpit**.

> Say: the same candidate has a different code for every company.

## Part 4: Candidate answers, contact is revealed

1. As the candidate open **Requests** and **Accept**.
2. As the company open **Requests**: now the name and e-mail are shown (Copy email, Compose in Gmail).
3. Optional: as the candidate turn sharing **OFF**; refresh the company Matches page and the card is gone.

## Part 5: Audit trail

As the admin open the **Audit** page: logins, uploads, consent changes, requests and the reveal are listed with ids only, never personal text.

## Questions you can expect

- *Is this automatic hiring?* No. It is decision support; a human decides.
- *Where do the 300 resumes come from?* The placement cell already holds them. They stay unowned and invisible until each student claims theirs and consents.
- *How is the score calculated?* 70% required + 20% nice-to-have + 10% domain match.
- *What are the limits?* See "Known limitations" in the README.
