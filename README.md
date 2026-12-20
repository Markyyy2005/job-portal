<<<<<<< HEAD
# JobPortal — Automated Recruitment and Screening Platform

JobPortal is the capstone implementation of **JobPortal: An Automated Recruitment and Screening Platform (ARSP)**. It centralizes job postings, applicant profiles, resume uploads/parsing, criteria-based screening, candidate ranking, interview scheduling, evaluations, pipeline management, and recruitment analytics.

The implementation follows the supplied project plan and ERD terminology. The project plan specifies React.js + Tailwind CSS, Node.js + Express.js, PostgreSQL, PDF/DOCX parsing, JWT + bcrypt, Chart.js, and Git. fileciteturn0file0L114-L127 The supplied ERD models `USERS`, `JOB_POSTINGS`, `APPLICANT_PROFILES`, `RESUMES`, and `APPLICATIONS`; the database in this repository follows those relationships and adds interview/evaluation columns because those use cases are required by the existing application UI.
//http://localhost:8080
## 1. What this version delivers

- React + Vite frontend with Tailwind CSS.
- Node.js + Express REST API.
- **Neon PostgreSQL** as the persistent database.
- JWT authentication and bcrypt password hashing.
- Role-based access control for HR Manager, Hiring Manager, Interviewer, and Applicant.
- Job posting CRUD and weighted screening criteria.
- PDF/DOCX resume text extraction; scanned image resumes are classified for manual review.
- Automated keyword-based screening and candidate scoring.
- Ranked applicant pipeline.
- Interview scheduling and interviewer evaluation.
- Recruitment dashboard and analytics.
- Docker Desktop / Docker Compose for the running application.
- Local resume storage through a Docker named volume.

The project plan identifies the same major features: job posting management, resume parsing/screening, candidate scoring/ranking, applicant monitoring, interview scheduling, evaluation forms, and analytics. fileciteturn0file0L65-L97

## Username and Password
1. HR Manager
  oplegerms@gmail.com
  quickhrarsp1
2. Hiring Manager
   ricobusbuscapua@gmail.com
   quickhrarsp2
3. Interview
  jaslenelaride@gmail.com
  quickhrarsp3
4. Applicant
   applicant@quickhr.dev
   Password123!

## 2. Architecture

```text
Browser
   |
   v
Docker Desktop
   |
   +--> Nginx / React frontend :8080
   |       |
   |       +---- /api/* ------> Express backend :5000
   |                              |
   |                              +--> Neon PostgreSQL
   |                              |
   |                              +--> /app/uploads (Docker volume)
   |
   +--> quickhr_uploads volume
```

The supplied project plan describes a client-server architecture with a React frontend, Express application server, and PostgreSQL database server. fileciteturn0file0L840-L863 Docker is used here for the application runtime while **Neon Console hosts PostgreSQL**.

## 3. Repository structure

```text
quickhr/
├── backend/
│   ├── src/
│   │   ├── db/
│   │   │   ├── connection.js
│   │   │   ├── schema.sql
│   │   │   └── seed.js
│   │   ├── middleware/auth.js
│   │   ├── routes/
│   │   ├── utils/
│   │   └── server.js
│   ├── uploads/
│   ├── .env.example
│   └── package.json
├── frontend/
│   ├── src/
│   └── package.json
├── docs/JobPortal_ERD.mermaid
├── docker/nginx.conf
├── Dockerfile.backend
├── Dockerfile.frontend
├── compose.yaml
├── .env.example
└── README.md
```

## 4. Prerequisites

Install:

1. **Docker Desktop**. Docker recommends Docker Desktop because it includes Docker Engine, Docker CLI, and Docker Compose. urlDocker Compose installation guideturn0search3
2. A **Neon** account.
3. Git, if you are cloning the repository.

Verify Docker:

```bash
docker --version
docker compose version
```

## 5. Create the Neon PostgreSQL database

### Step 1 — Open Neon Console

Create a new Neon project from the Neon Console. Neon creates a PostgreSQL database and provides a connection URI for it. citeturn0search4

### Step 2 — Choose project settings

Suggested capstone settings:

- Project name: `quickhr`
- Database: `quickhr`
- Role: your preferred Neon database role
- Region: choose the region closest to your users
- PostgreSQL: use the currently supported version offered by Neon

### Step 3 — Copy the connection string

In Neon Console, open the connection details for the project/database and copy the **pooled** PostgreSQL connection string for the application. Neon exposes both normal and pooled connection URIs; its API supports `pooled=true` to return the pooler URI. citeturn0search10

It will look similar to:

```text
postgresql://USER:PASSWORD@HOST/DBNAME?sslmode=require
```

**Do not commit this value to Git.**

## 6. Configure the project environment

From the project root:

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Open `.env` and set:

```env
DATABASE_URL=postgresql://USER:PASSWORD@HOST/DBNAME?sslmode=require
DATABASE_SSL=true
DB_POOL_MAX=10
JWT_SECRET=replace-with-a-long-random-secret-at-least-32-characters
JWT_EXPIRES_IN=8h
```

Docker Compose reads `.env` for interpolation, and Compose supports passing environment values to services with `environment` or `env_file`. citeturn0search7turn0search0

## 7. Start JobPortal with Docker Desktop

Open Docker Desktop and make sure the Docker engine is running.

From the JobPortal project root:

```bash
docker compose build
docker compose up -d
docker compose up -d --build
docker compose ps
docker compose logs backend
docker compose logs frontend
docker compose exec backend npm run seed
docker compose logs backend --tail 50

https://myaccount.google.com/apppasswords
```

Check the containers:

```bash
docker compose ps
```

View backend logs:

```bash
docker compose logs -f backend
```

View frontend logs:

```bash
docker compose logs -f frontend
```

The backend automatically creates/updates the PostgreSQL schema when it starts. The frontend waits for the backend health check before starting.

## 8. Seed the Neon database

Run the seed command inside the backend container:

```bash
docker compose exec backend npm run seed
```

This creates four demo accounts and one sample job posting.

### Demo accounts

Password for all demo accounts:

```text
Password123!
```

| Role | Email |
|---|---|
| HR Manager | `hr@quickhr.dev` |
| Hiring Manager | `hiring.manager@quickhr.dev` |
| Interviewer | `interviewer@quickhr.dev` |
| Applicant | `applicant@quickhr.dev` |

## 9. Open the running system

Open:

```text
http://localhost:8080
```

The Nginx container serves the React application and proxies `/api` requests to the Express backend.

Backend health check:

```text
http://localhost:8080/api/health
```

Expected response:

```json
{
  "status": "ok",
  "service": "JobPortal API",
  "database": "connected"
}
```

## 10. Test the complete capstone workflow

### Applicant

1. Log in as `applicant@quickhr.dev`.
2. Open **My Profile**.
3. Complete the applicant profile.
4. Upload a PDF or DOCX resume.
5. Open **Browse Jobs**.
6. Open `Frontend Developer (React)`.
7. Apply using the uploaded resume.
8. Open **My Applications** and verify the status.

### Hiring Manager

1. Log in as `hiring.manager@quickhr.dev`.
2. Open **Applicant Pipeline**.
3. Confirm that the application has a screening score.
4. Review the candidate ranking.
5. Schedule an interview.
6. Move the candidate through the pipeline when appropriate.

### Interviewer

1. Log in as `interviewer@quickhr.dev`.
2. Open **My Interviews**.
3. Review the scheduled interview.
4. Submit an evaluation score and notes.
5. Confirm that the application becomes `interviewed`.

### Hiring Manager / HR Manager

1. Review the evaluated candidate.
2. Move the candidate to `hired` or `rejected`.
3. Open **Reports & Analytics**.
4. Confirm application totals, status distribution, and job-level statistics.

## 11. Resume parsing and scoring

JobPortal supports PDF and DOCX text extraction using `pdf-parse` and `mammoth`. The project plan specifies those libraries and Tesseract OCR for scanned resumes. fileciteturn0file0L121-L125

Current capstone implementation:

1. Applicant uploads a resume.
2. PDF text is extracted with `pdf-parse`.
3. DOCX text is extracted with `mammoth`.
4. Image/scanned files are classified as `scanned` for manual review.
5. A job stores weighted screening criteria in PostgreSQL JSONB.
6. On application, each keyword/phrase is checked against parsed resume text.
7. The weighted matches are converted into a 0–100 score.
8. Applications with parsed text start in `screened`; applications without parsed text remain `applied`.
9. The pipeline sorts candidates by score descending.

The scoring engine is intentionally criteria-based rather than a semantic AI recruiter. This matches the project goal of standardized criteria-based evaluation. fileciteturn0file0L49-L55

## 12. PostgreSQL / Neon database

The PostgreSQL schema is in:

```text
backend/src/db/schema.sql
```

It implements:

- `users`
- `job_postings`
- `applicant_profiles`
- `resumes`
- `applications`

The supplied ERD defines the same core entities and relationships. The project plan also explicitly identifies PostgreSQL as the database technology. fileciteturn0file0L114-L127

### Interview/evaluation extension

The existing capstone UI requires interview scheduling and evaluation. Those fields are therefore stored on `applications`:

- `interview_datetime`
- `interview_notes`
- `evaluation_score`
- `evaluation_notes`
- `evaluated_by`
- `updated_at`

This keeps the supplied ERD's core entities intact while making the implemented use cases functional.

## 13. Docker Desktop operations

Start:

```bash
docker compose up -d
```

Stop:

```bash
docker compose down
```

Stop and remove application containers plus the upload volume:

```bash
docker compose down -v
```

Rebuild after source changes:

```bash
docker compose build --no-cache
docker compose up -d
```

Check logs:

```bash
docker compose logs -f backend
docker compose logs -f frontend
```

Docker recommends rebuilding and recreating the affected service when application code changes. citeturn0search11

## 14. Development without Docker

Docker is the recommended capstone demonstration path, but the backend/frontend can also run directly with Node.js.

### Backend

```bash
cd backend
npm install
cp .env.example .env
npm run seed
npm run dev
```

### Frontend

In another terminal:

```bash
cd frontend
npm install
npm run dev
```

For direct Vite development, the existing Vite configuration proxies `/api` and `/uploads` to `localhost:5000`.

## 15. Important environment/security rules

- Never commit `.env`.
- Never put the Neon password in source code.
- Use a strong `JWT_SECRET`.
- Use the Neon pooled connection string for the application container.
- Keep applicant resumes out of Git; they are stored in the Docker `quickhr_uploads` volume.
- For production, use a proper secret-management mechanism instead of ordinary environment variables where possible. Docker's documentation specifically recommends caution with sensitive values and considering secrets. citeturn0search6

## 16. Troubleshooting

### `DATABASE_URL is required`

Make sure `.env` exists in the project root and contains `DATABASE_URL`.

Then restart:

```bash
docker compose down
docker compose up -d
```

### Database is unavailable

Check:

```bash
docker compose logs backend
```

Verify that the Neon connection string is correct and that it includes SSL, normally through `?sslmode=require`.

### Frontend shows API errors

Check backend health:

```text
http://localhost:8080/api/health
```

Then check:

```bash
docker compose ps
docker compose logs backend
```

### Port 8080 is already in use

Change the host port in `compose.yaml`:

```yaml
ports:
  - "8081:80"
```

Then use:

```text
http://localhost:8081
```

### Resume upload fails

The application accepts PDF, DOCX, PNG, JPG, and JPEG and limits uploads to 10 MB. Make sure the Docker backend container has its upload volume mounted and inspect backend logs.

## 17. Capstone acceptance checklist

- [ ] Docker Desktop installed and running.
- [ ] Neon project created.
- [ ] Neon PostgreSQL connection string copied.
- [ ] `.env` created from `.env.example`.
- [ ] `DATABASE_URL` configured.
- [ ] `JWT_SECRET` configured.
- [ ] `docker compose build` completed.
- [ ] `docker compose up -d` completed.
- [ ] Backend health returns `database: connected`.
- [ ] `docker compose exec backend npm run seed` completed.
- [ ] Login works for all four roles.
- [ ] Applicant profile can be edited.
- [ ] Resume can be uploaded.
- [ ] Job can be viewed/applied to.
- [ ] Screening score appears in the pipeline.
- [ ] Candidate can be shortlisted.
- [ ] Interview can be scheduled.
- [ ] Interview evaluation can be submitted.
- [ ] Candidate can be hired/rejected.
- [ ] Analytics dashboard displays recruitment data.

## 18. Alignment with the supplied project plan

The supplied plan calls for Agile, three iterations, unit/feature/regression/UAT testing, Git feature branches, and an 80% service-layer coverage target. fileciteturn0file0L763-L779 fileciteturn0file0L648-L655

The implementation here focuses on making the capstone runnable end-to-end first. Before final academic submission, the team should add the project's formal Software Test Document, execute the full test matrix, and record UAT results with the Product Owner as described in the plan. fileciteturn0file0L881-L890

## 19. Official setup references

- Docker Compose installation: urlDocker documentationturn0search3
- Docker Compose environment variables: urlDocker environment variables documentationturn0search0
- Neon project API / project creation reference: urlNeon project documentationturn0search4
- Neon connection URI reference: urlNeon connection URI documentationturn0search10

## 20. Academic source basis

This implementation was based on the uploaded **Software Project Management Plan for JobPortal: An Automated Recruitment and Screening Platform** and the supplied `JobPortal_ERD.mermaid`. The project plan identifies the system's purpose as reducing hiring time and manual workload through automated resume parsing, screening, and criteria-based ranking. fileciteturn0file0L33-L55
=======
# job-portal
>>>>>>> 6eddec6ba940e2406387d7d9ee76a221ce3cd1f5
