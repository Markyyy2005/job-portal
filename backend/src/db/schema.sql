-- JobPortal PostgreSQL schema for Neon.
-- Based on JobPortal_ERD.mermaid, with interview/evaluation fields required by the SRS use cases.

CREATE TABLE IF NOT EXISTS users (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name       VARCHAR(150) NOT NULL,
    email           VARCHAR(255) NOT NULL UNIQUE,
    password_hash   TEXT NOT NULL,
    role            VARCHAR(30) NOT NULL CHECK (role IN ('hr_manager','hiring_manager','interviewer','applicant')),
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS job_postings (
    id                  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    title               VARCHAR(200) NOT NULL,
    description         TEXT NOT NULL,
    requirements        TEXT NOT NULL,
    screening_criteria  JSONB NOT NULL DEFAULT '[]'::jsonb,
    status              VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','open','closed')),
    created_by          INTEGER NOT NULL REFERENCES users(id),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS applicant_profiles (
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
    phone       VARCHAR(50),
    address     TEXT,
    summary     TEXT,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS resumes (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    applicant_id    INTEGER NOT NULL REFERENCES applicant_profiles(id) ON DELETE CASCADE,
    file_path       VARCHAR(500) NOT NULL,
    file_format     VARCHAR(20) NOT NULL CHECK (file_format IN ('pdf','docx','scanned')),
    parsed_text     TEXT,
    uploaded_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS applications (
    id                  INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    job_posting_id      INTEGER NOT NULL REFERENCES job_postings(id) ON DELETE CASCADE,
    applicant_id        INTEGER NOT NULL REFERENCES applicant_profiles(id) ON DELETE CASCADE,
    resume_id           INTEGER NOT NULL REFERENCES resumes(id),
    status              VARCHAR(20) NOT NULL DEFAULT 'applied' CHECK (status IN ('applied','screened','shortlisted','interviewed','hired','rejected')),
    score               NUMERIC(5,2),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    interview_datetime  TIMESTAMPTZ,
    interview_notes     TEXT,
    evaluation_score    NUMERIC(5,2),
    evaluation_notes    TEXT,
    evaluated_by        INTEGER REFERENCES users(id),
    UNIQUE (job_posting_id, applicant_id)
);

CREATE INDEX IF NOT EXISTS idx_applications_job ON applications(job_posting_id);
CREATE INDEX IF NOT EXISTS idx_applications_applicant ON applications(applicant_id);
CREATE INDEX IF NOT EXISTS idx_resumes_applicant ON resumes(applicant_id);
CREATE INDEX IF NOT EXISTS idx_job_postings_status ON job_postings(status);
CREATE INDEX IF NOT EXISTS idx_applications_interview_datetime ON applications(interview_datetime);

-- Forgot-password / email verification support.
-- reset_code_hash: bcrypt hash of the 6-digit code emailed to the user (never store the raw code).
-- reset_code_expires: code is valid for a short window only.
-- reset_verified: set true once the correct code has been confirmed, required before allowing password reset.
ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_code_hash TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_code_expires TIMESTAMPTZ;
ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_verified BOOLEAN NOT NULL DEFAULT FALSE;
-- avatar_path: relative path (under backend/uploads) to the user's uploaded profile photo, served via /uploads.
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_path VARCHAR(500);
-- Extra applicant profile details: professional link and free-text skills/experience/education.
ALTER TABLE applicant_profiles ADD COLUMN IF NOT EXISTS linkedin_url VARCHAR(300);
ALTER TABLE applicant_profiles ADD COLUMN IF NOT EXISTS skills TEXT;
ALTER TABLE applicant_profiles ADD COLUMN IF NOT EXISTS work_experience TEXT;
ALTER TABLE applicant_profiles ADD COLUMN IF NOT EXISTS education TEXT;

-- Additional applicant profile details: personal info, certifications, and an emergency contact
-- (mirrors the same fields added to the users table for the HR-side roles).
ALTER TABLE applicant_profiles ADD COLUMN IF NOT EXISTS date_of_birth DATE;
ALTER TABLE applicant_profiles ADD COLUMN IF NOT EXISTS gender VARCHAR(30);
ALTER TABLE applicant_profiles ADD COLUMN IF NOT EXISTS certifications TEXT;
ALTER TABLE applicant_profiles ADD COLUMN IF NOT EXISTS emergency_contact_name VARCHAR(150);
ALTER TABLE applicant_profiles ADD COLUMN IF NOT EXISTS emergency_contact_phone VARCHAR(50);

-- Same generic profile details, but on the users table so EVERY role (hr_manager, hiring_manager,
-- interviewer) can also keep a profile, not just applicants.
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(50);
ALTER TABLE users ADD COLUMN IF NOT EXISTS address TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS summary TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS linkedin_url VARCHAR(300);
ALTER TABLE users ADD COLUMN IF NOT EXISTS skills TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS work_experience TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS education TEXT;

-- Additional profile details: personal info, certifications, and an emergency contact.
ALTER TABLE users ADD COLUMN IF NOT EXISTS date_of_birth DATE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS gender VARCHAR(30);
ALTER TABLE users ADD COLUMN IF NOT EXISTS certifications TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS emergency_contact_name VARCHAR(150);
ALTER TABLE users ADD COLUMN IF NOT EXISTS emergency_contact_phone VARCHAR(50);



CREATE OR REPLACE FUNCTION jobportal_set_updated_at() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

ALTER TABLE users ADD COLUMN IF NOT EXISTS reset_verified BOOLEAN NOT NULL DEFAULT FALSE;

-- Detailed per-criterion screening breakdown, e.g.
-- { "matched": [{"keyword":"react","weight":20}], "missing": [...], "requiredMissing": [...] }
ALTER TABLE applications ADD COLUMN IF NOT EXISTS score_breakdown JSONB;

CREATE OR REPLACE FUNCTION jobportal_set_updated_at() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = NOW(); RETURN NEW; END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_applications_updated_at ON applications;
CREATE TRIGGER trg_applications_updated_at BEFORE UPDATE ON applications
FOR EACH ROW EXECUTE FUNCTION jobportal_set_updated_at();

-- Job posting details: location, salary range, application deadline
ALTER TABLE job_postings ADD COLUMN IF NOT EXISTS location VARCHAR(200);
ALTER TABLE job_postings ADD COLUMN IF NOT EXISTS salary_min NUMERIC(12,2);
ALTER TABLE job_postings ADD COLUMN IF NOT EXISTS salary_max NUMERIC(12,2);
ALTER TABLE job_postings ADD COLUMN IF NOT EXISTS application_deadline DATE;

-- More job posting details: employment type, work setup, number of vacancies, department.
ALTER TABLE job_postings ADD COLUMN IF NOT EXISTS employment_type VARCHAR(20);
ALTER TABLE job_postings ADD COLUMN IF NOT EXISTS work_setup VARCHAR(20);
ALTER TABLE job_postings ADD COLUMN IF NOT EXISTS vacancies INTEGER NOT NULL DEFAULT 1;
ALTER TABLE job_postings ADD COLUMN IF NOT EXISTS department VARCHAR(100);


-- In-app notifications (bell icon) for every role.
CREATE TABLE IF NOT EXISTS notifications (
    id          INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id     INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    type        VARCHAR(40) NOT NULL,
    title       VARCHAR(200) NOT NULL,
    message     TEXT,
    link        VARCHAR(300),
    is_read     BOOLEAN NOT NULL DEFAULT FALSE,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, is_read, created_at DESC);

-- ===== Interview rating (1-100%) =====
-- evaluation_rating: overall rating 1-100. evaluation_criteria: per-criterion ratings, e.g.
-- {"technical":80,"communication":90,"problem_solving":70,"culture_fit":85}
-- evaluation_recommendation: interviewer's suggestion to HR (hire / hold / reject).
ALTER TABLE applications ADD COLUMN IF NOT EXISTS evaluation_rating NUMERIC(5,2);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS evaluation_criteria JSONB;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS evaluation_recommendation VARCHAR(10);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS evaluated_at TIMESTAMPTZ;
-- Old evaluations were scored out of 10: convert them once (only rows that have no rating yet).
UPDATE applications SET evaluation_rating = evaluation_score * 10
 WHERE evaluation_rating IS NULL AND evaluation_score IS NOT NULL;

-- ===== Settings & privacy: notification preferences =====
ALTER TABLE users ADD COLUMN IF NOT EXISTS pref_in_app_notifications BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS pref_email_notifications BOOLEAN NOT NULL DEFAULT TRUE;


-- ===== Applicants: saved (bookmarked) jobs =====
CREATE TABLE IF NOT EXISTS saved_jobs (
    id              INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id         INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    job_posting_id  INTEGER NOT NULL REFERENCES job_postings(id) ON DELETE CASCADE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, job_posting_id)
);
CREATE INDEX IF NOT EXISTS idx_saved_jobs_user ON saved_jobs(user_id);