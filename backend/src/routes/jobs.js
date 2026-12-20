const express = require('express');
const { query } = require('../db/connection');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();
const STAFF = ['hr_manager', 'hiring_manager', 'interviewer'];

const EMPLOYMENT_TYPES = ['full_time', 'part_time', 'contract', 'internship'];
const WORK_SETUPS = ['on_site', 'remote', 'hybrid'];

// DATE columns come back from pg as JS Date objects (local midnight) - send them as YYYY-MM-DD.
function toDateString(d) {
  if (!d) return null;
  if (typeof d === 'string') return d.slice(0, 10);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function serializeJob(j, { includeStats = false } = {}) {
  const job = {
    ...j,
    screening_criteria: j.screening_criteria || [],
    salary_min: j.salary_min === null || j.salary_min === undefined ? null : Number(j.salary_min),
    salary_max: j.salary_max === null || j.salary_max === undefined ? null : Number(j.salary_max),
    application_deadline: toDateString(j.application_deadline),
    vacancies: j.vacancies ? Number(j.vacancies) : 1,
  };
  if (includeStats) {
    job.applicant_count = Number(j.applicant_count || 0);
    job.shortlisted_count = Number(j.shortlisted_count || 0);
  } else {
    delete job.applicant_count;
    delete job.shortlisted_count;
  }
  return job;
}

// '' / undefined / null -> null, otherwise a number (or NaN if invalid)
function toNumberOrNull(v) {
  if (v === '' || v === undefined || v === null) return null;
  return Number(v);
}

function validateDetails({ salary_min, salary_max, application_deadline, employment_type, work_setup, vacancies }) {
  if (Number.isNaN(salary_min) || Number.isNaN(salary_max)) return 'Salary must be a number.';
  if ((salary_min !== null && salary_min < 0) || (salary_max !== null && salary_max < 0)) return 'Salary cannot be negative.';
  if (salary_min !== null && salary_max !== null && salary_min > salary_max) return 'Minimum salary cannot be higher than maximum salary.';
  if (application_deadline && Number.isNaN(Date.parse(application_deadline))) return 'Application deadline is not a valid date.';
  if (employment_type && !EMPLOYMENT_TYPES.includes(employment_type)) return 'Invalid employment type.';
  if (work_setup && !WORK_SETUPS.includes(work_setup)) return 'Invalid work setup.';
  if (!Number.isInteger(vacancies) || vacancies < 1 || vacancies > 1000) return 'Vacancies must be a whole number from 1 to 1000.';
  return null;
}

// Jobs whose application deadline has passed are closed automatically.
async function closeExpiredJobs() {
  await query(`UPDATE job_postings SET status='closed' WHERE status='open' AND application_deadline IS NOT NULL AND application_deadline < CURRENT_DATE`);
}

const LIST_WITH_STATS = `
  SELECT j.*,
    (SELECT COUNT(*) FROM applications a WHERE a.job_posting_id = j.id)::int AS applicant_count,
    (SELECT COUNT(*) FROM applications a WHERE a.job_posting_id = j.id AND a.status = 'shortlisted')::int AS shortlisted_count
  FROM job_postings j`;

router.get('/', authenticate, async (req, res, next) => {
  try {
    await closeExpiredJobs();
    const staff = STAFF.includes(req.user.role);
    const r = await query(
      staff
        ? `${LIST_WITH_STATS} ORDER BY j.created_at DESC`
        : `SELECT * FROM job_postings WHERE status='open' ORDER BY created_at DESC`
    );
    res.json({ jobs: r.rows.map((j) => serializeJob(j, { includeStats: staff })) });
  } catch (e) { next(e); }
});

router.get('/:id', authenticate, async (req, res, next) => {
  try {
    const r = await query('SELECT * FROM job_postings WHERE id=$1', [req.params.id]);
    if (!r.rows[0]) return res.status(404).json({ error: 'Job posting not found.' });
    res.json({ job: serializeJob(r.rows[0]) });
  } catch (e) { next(e); }
});

router.post('/', authenticate, authorize('hr_manager', 'hiring_manager'), async (req, res, next) => {
  try {
    const { title, description, requirements, screening_criteria, status, application_deadline } = req.body;
    if (!title || !description || !requirements) {
      return res.status(400).json({ error: 'title, description, and requirements are required.' });
    }
    const location = req.body.location || null;
    const department = (req.body.department || '').trim() || null;
    const employment_type = req.body.employment_type || null;
    const work_setup = req.body.work_setup || null;
    const vacancies = req.body.vacancies === undefined || req.body.vacancies === '' ? 1 : Number(req.body.vacancies);
    const salary_min = toNumberOrNull(req.body.salary_min);
    const salary_max = toNumberOrNull(req.body.salary_max);
    const deadline = application_deadline || null;
    const problem = validateDetails({ salary_min, salary_max, application_deadline: deadline, employment_type, work_setup, vacancies });
    if (problem) return res.status(400).json({ error: problem });

    const r = await query(
      `INSERT INTO job_postings(title,description,requirements,screening_criteria,status,created_by,location,salary_min,salary_max,application_deadline,employment_type,work_setup,vacancies,department)
       VALUES($1,$2,$3,$4::jsonb,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) RETURNING *`,
      [title, description, requirements, JSON.stringify(Array.isArray(screening_criteria) ? screening_criteria : []),
        status || 'draft', req.user.id, location, salary_min, salary_max, deadline, employment_type, work_setup, vacancies, department]
    );
    res.status(201).json({ job: serializeJob(r.rows[0], { includeStats: true }) });
  } catch (e) { next(e); }
});

// Duplicate a posting as a new draft (same details and screening criteria, no deadline).
router.post('/:id/duplicate', authenticate, authorize('hr_manager', 'hiring_manager'), async (req, res, next) => {
  try {
    const r = await query(
      `INSERT INTO job_postings(title,description,requirements,screening_criteria,status,created_by,location,salary_min,salary_max,application_deadline,employment_type,work_setup,vacancies,department)
       SELECT LEFT('Copy of ' || title, 200), description, requirements, screening_criteria, 'draft', $2, location, salary_min, salary_max, NULL, employment_type, work_setup, vacancies, department
       FROM job_postings WHERE id = $1
       RETURNING *`,
      [req.params.id, req.user.id]
    );
    if (!r.rows[0]) return res.status(404).json({ error: 'Job posting not found.' });
    res.status(201).json({ job: serializeJob(r.rows[0], { includeStats: true }) });
  } catch (e) { next(e); }
});

router.put('/:id', authenticate, authorize('hr_manager', 'hiring_manager'), async (req, res, next) => {
  try {
    const old = (await query('SELECT * FROM job_postings WHERE id=$1', [req.params.id])).rows[0];
    if (!old) return res.status(404).json({ error: 'Job posting not found.' });

    const b = req.body;
    const has = (k) => Object.prototype.hasOwnProperty.call(b, k);
    const location = has('location') ? (b.location || null) : old.location;
    const department = has('department') ? ((b.department || '').trim() || null) : old.department;
    const employment_type = has('employment_type') ? (b.employment_type || null) : old.employment_type;
    const work_setup = has('work_setup') ? (b.work_setup || null) : old.work_setup;
    const vacancies = has('vacancies') ? (b.vacancies === '' || b.vacancies === null ? 1 : Number(b.vacancies)) : Number(old.vacancies || 1);
    const salary_min = has('salary_min') ? toNumberOrNull(b.salary_min) : (old.salary_min === null ? null : Number(old.salary_min));
    const salary_max = has('salary_max') ? toNumberOrNull(b.salary_max) : (old.salary_max === null ? null : Number(old.salary_max));
    const deadline = has('application_deadline') ? (b.application_deadline || null) : toDateString(old.application_deadline);
    const problem = validateDetails({ salary_min, salary_max, application_deadline: deadline, employment_type, work_setup, vacancies });
    if (problem) return res.status(400).json({ error: problem });

    const r = await query(
      `UPDATE job_postings SET title=$1,description=$2,requirements=$3,screening_criteria=$4::jsonb,status=$5,
         location=$6,salary_min=$7,salary_max=$8,application_deadline=$9,employment_type=$10,work_setup=$11,vacancies=$12,department=$13
       WHERE id=$14 RETURNING *`,
      [b.title ?? old.title, b.description ?? old.description, b.requirements ?? old.requirements,
        JSON.stringify(b.screening_criteria ?? old.screening_criteria), b.status ?? old.status,
        location, salary_min, salary_max, deadline, employment_type, work_setup, vacancies, department, req.params.id]
    );
    res.json({ job: serializeJob(r.rows[0], { includeStats: true }) });
  } catch (e) { next(e); }
});

router.delete('/:id', authenticate, authorize('hr_manager', 'hiring_manager'), async (req, res, next) => {
  try {
    const r = await query('DELETE FROM job_postings WHERE id=$1 RETURNING id', [req.params.id]);
    if (!r.rows[0]) return res.status(404).json({ error: 'Job posting not found.' });
    res.status(204).send();
  } catch (e) { next(e); }
});

module.exports = router;