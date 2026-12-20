const express = require('express');
const { query } = require('../db/connection');
const { authenticate, authorize } = require('../middleware/auth');
const { scoreApplication } = require('../utils/scoring');
const { sendStatusUpdateEmail, sendInterviewInviteEmail } = require('../utils/mailer');
const { createNotification, notifyRoles } = require('../utils/notifications');

const router = express.Router();

const STATUSES = ['applied', 'screened', 'shortlisted', 'interviewed', 'hired', 'rejected'];

// Best-effort email helper: never let a mail-server error break an HR action.
async function notify(fn, ...args) {
  try {
    await fn(...args);
  } catch (e) {
    console.error('[mailer] notification failed:', e.message);
  }
}

// Applicant + job info for an application (used for emails and in-app notifications).
async function getAppInfo(applicationId) {
  const r = await query(
    `SELECT u.id AS user_id, u.full_name, u.email, u.pref_email_notifications, j.id AS job_id, j.title AS job_title
     FROM applications a
     JOIN applicant_profiles ap ON ap.id = a.applicant_id
     JOIN users u ON u.id = ap.user_id
     JOIN job_postings j ON j.id = a.job_posting_id
     WHERE a.id = $1`,
    [applicationId]
  );
  return r.rows[0];
}

// What the applicant sees in their bell when HR/Hiring Manager moves them to a new stage.
function statusNotification(status, jobTitle) {
  switch (status) {
    case 'screened':
      return { type: 'status_update', title: 'Application screened', message: `Your application for ${jobTitle} has been screened and is under review.` };
    case 'shortlisted':
      return { type: 'status_approved', title: 'You’ve been shortlisted!', message: `Good news! Your application for ${jobTitle} was approved and you’re now shortlisted.` };
    case 'interviewed':
      return { type: 'status_update', title: 'Interview completed', message: `Your interview for ${jobTitle} is done. We’ll update you on the result soon.` };
    case 'hired':
      return { type: 'status_approved', title: 'Congratulations, you’re hired!', message: `You’ve been hired for ${jobTitle}. Welcome aboard!` };
    case 'rejected':
      return { type: 'status_rejected', title: 'Application update', message: `Thank you for applying for ${jobTitle}. Unfortunately, you were not selected this time.` };
    default:
      return { type: 'status_update', title: 'Application received', message: `Your application for ${jobTitle} is now being reviewed.` };
  }
}

// ---------------------------------------------------------------- APPLY
router.post('/', authenticate, authorize('applicant'), async (req, res, next) => {
  try {
    const { job_posting_id, resume_id } = req.body;
    if (!job_posting_id || !resume_id) {
      return res.status(400).json({ error: 'job_posting_id and resume_id are required.' });
    }

    const p = (await query('SELECT * FROM applicant_profiles WHERE user_id=$1', [req.user.id])).rows[0];
    if (!p) return res.status(400).json({ error: 'Complete your applicant profile first.' });

    const job = (await query('SELECT * FROM job_postings WHERE id=$1', [job_posting_id])).rows[0];
    if (!job || job.status !== 'open') {
      return res.status(400).json({ error: 'This job posting is not open for applications.' });
    }

    if (job.application_deadline) {
      const end = new Date(job.application_deadline);
      end.setHours(23, 59, 59, 999);
      if (end < new Date()) {
        return res.status(400).json({ error: 'The application deadline for this job has passed.' });
      }
    }

    const resume = (await query('SELECT * FROM resumes WHERE id=$1 AND applicant_id=$2', [resume_id, p.id])).rows[0];
    if (!resume) return res.status(400).json({ error: 'Resume not found for this applicant.' });

    const existing = (await query('SELECT id FROM applications WHERE job_posting_id=$1 AND applicant_id=$2', [job_posting_id, p.id])).rows[0];
    if (existing) return res.status(409).json({ error: 'You have already applied to this job.' });

    const result = scoreApplication(resume.parsed_text, job.screening_criteria);
    const status = result.score === null ? 'applied' : 'screened';

    const r = await query(
      'INSERT INTO applications(job_posting_id,applicant_id,resume_id,status,score,score_breakdown) VALUES($1,$2,$3,$4,$5,$6::jsonb) RETURNING *',
      [
        job_posting_id,
        p.id,
        resume_id,
        status,
        result.score,
        JSON.stringify({
          matched: result.matched,
          missing: result.missing,
          requiredMissing: result.requiredMissing,
          autoRejected: result.autoRejected,
        }),
      ]
    );
    const application = r.rows[0];

    const prefRow = (await query('SELECT pref_email_notifications FROM users WHERE id=$1', [req.user.id])).rows[0];
    if (prefRow?.pref_email_notifications !== false) {
      notify(sendStatusUpdateEmail, req.user.email, req.user.full_name, job.title, 'applied');
    }

    // In-app: tell HR Managers + Hiring Managers that someone applied
    await notifyRoles(['hr_manager', 'hiring_manager'], {
      type: 'new_application',
      title: 'New applicant',
      message: `${req.user.full_name} applied for ${job.title}.`,
      link: `/pipeline?job=${job.id}&app=${application.id}`,
    });

    // In-app: confirm to the applicant
    await createNotification({
      userId: req.user.id,
      type: 'status_update',
      title: 'Application submitted',
      message: `Your application for ${job.title} was submitted successfully.`,
      link: '/applications',
    });

    res.status(201).json({ application });
  } catch (e) {
    next(e);
  }
});

// ---------------------------------------------------------------- MY APPLICATIONS
router.get('/mine', authenticate, authorize('applicant'), async (req, res, next) => {
  try {
    const p = (await query('SELECT id FROM applicant_profiles WHERE user_id=$1', [req.user.id])).rows[0];
    if (!p) return res.json({ applications: [] });

    const r = await query(
      `SELECT a.*, j.title AS job_title, j.status AS job_status
       FROM applications a
       JOIN job_postings j ON j.id = a.job_posting_id
       WHERE a.applicant_id = $1
       ORDER BY a.created_at DESC`,
      [p.id]
    );
    res.json({ applications: r.rows });
  } catch (e) {
    next(e);
  }
});

// ---------------------------------------------------------------- WITHDRAW (applicant)
// An applicant can take back an application only while it is still 'applied' or 'screened'.
router.delete('/:id', authenticate, authorize('applicant'), async (req, res, next) => {
  try {
    const p = (await query('SELECT id FROM applicant_profiles WHERE user_id=$1', [req.user.id])).rows[0];
    if (!p) return res.status(404).json({ error: 'Application not found.' });

    const found = await query(
      `SELECT a.id, a.status, j.id AS job_id, j.title AS job_title
       FROM applications a JOIN job_postings j ON j.id = a.job_posting_id
       WHERE a.id=$1 AND a.applicant_id=$2`,
      [req.params.id, p.id]
    );
    const app = found.rows[0];
    if (!app) return res.status(404).json({ error: 'Application not found.' });
    if (!['applied', 'screened'].includes(app.status)) {
      return res.status(409).json({ error: 'This application is already being reviewed and can no longer be withdrawn.' });
    }

    await query('DELETE FROM applications WHERE id=$1', [app.id]);

    await notifyRoles(['hr_manager', 'hiring_manager'], {
      type: 'application_withdrawn',
      title: 'Application withdrawn',
      message: `${req.user.full_name} withdrew their application for ${app.job_title}.`,
      link: `/pipeline?job=${app.job_id}`,
    });

    res.json({ message: 'Application withdrawn.' });
  } catch (e) {
    next(e);
  }
});

// ---------------------------------------------------------------- PIPELINE
router.get('/pipeline', authenticate, authorize('hr_manager', 'hiring_manager', 'interviewer'), async (req, res, next) => {
  try {
    const { job_posting_id } = req.query;
    const params = [];
    let sql = `SELECT a.*, u.full_name AS applicant_name, u.email AS applicant_email, u.avatar_path AS applicant_avatar_path, j.title AS job_title
               FROM applications a
               JOIN applicant_profiles ap ON ap.id = a.applicant_id
               JOIN users u ON u.id = ap.user_id
               JOIN job_postings j ON j.id = a.job_posting_id`;
    if (job_posting_id) {
      sql += ' WHERE a.job_posting_id=$1';
      params.push(job_posting_id);
    }
    sql += ' ORDER BY a.score DESC NULLS LAST, a.created_at ASC';

    const r = await query(sql, params);
    res.json({ applications: r.rows });
  } catch (e) {
    next(e);
  }
});

// ---------------------------------------------------------------- CSV EXPORT
// CSV export of the pipeline, optionally filtered by job posting — for offline review / spreadsheets.
router.get('/export', authenticate, authorize('hr_manager', 'hiring_manager'), async (req, res, next) => {
  try {
    const { job_posting_id } = req.query;
    const params = [];
    let sql = `SELECT a.id, j.title AS job_title, u.full_name AS applicant_name, u.email AS applicant_email,
                      a.status, a.score, a.interview_datetime, a.evaluation_score, a.created_at
               FROM applications a
               JOIN applicant_profiles ap ON ap.id = a.applicant_id
               JOIN users u ON u.id = ap.user_id
               JOIN job_postings j ON j.id = a.job_posting_id`;
    if (job_posting_id) {
      sql += ' WHERE a.job_posting_id=$1';
      params.push(job_posting_id);
    }
    sql += ' ORDER BY a.score DESC NULLS LAST, a.created_at ASC';

    const r = await query(sql, params);

    const header = ['ID', 'Job Title', 'Applicant Name', 'Email', 'Status', 'Score (%)', 'Interview Date', 'Evaluation Score', 'Applied At'];
    const escape = (v) => {
      if (v === null || v === undefined) return '';
      const s = String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };

    const lines = [header.join(',')];
    for (const row of r.rows) {
      lines.push(
        [
          row.id,
          row.job_title,
          row.applicant_name,
          row.applicant_email,
          row.status,
          row.score,
          row.interview_datetime ? new Date(row.interview_datetime).toISOString() : '',
          row.evaluation_score,
          new Date(row.created_at).toISOString(),
        ]
          .map(escape)
          .join(',')
      );
    }

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="jobportal-pipeline-${Date.now()}.csv"`);
    res.status(200).send(lines.join('\n'));
  } catch (e) {
    next(e);
  }
});

// ---------------------------------------------------------------- CHANGE STATUS
router.patch('/:id/status', authenticate, authorize('hr_manager', 'hiring_manager'), async (req, res, next) => {
  try {
    const { status } = req.body;
    if (!STATUSES.includes(status)) {
      return res.status(400).json({ error: `status must be one of: ${STATUSES.join(', ')}` });
    }

    const r = await query('UPDATE applications SET status=$1 WHERE id=$2 RETURNING *', [status, req.params.id]);
    if (!r.rows[0]) return res.status(404).json({ error: 'Application not found.' });

    const info = await getAppInfo(req.params.id);
    if (info) {
      if (info.pref_email_notifications !== false) notify(sendStatusUpdateEmail, info.email, info.full_name, info.job_title, status);

      // In-app: tell the applicant (approved / rejected / etc.)
      const n = statusNotification(status, info.job_title);
      await createNotification({ userId: info.user_id, ...n, link: '/applications' });
    }

    res.json({ application: r.rows[0] });
  } catch (e) {
    next(e);
  }
});

// ---------------------------------------------------------------- SCHEDULE INTERVIEW
router.patch('/:id/interview', authenticate, authorize('hr_manager', 'hiring_manager', 'interviewer'), async (req, res, next) => {
  try {
    const { interview_datetime, interview_notes } = req.body;
    if (!interview_datetime) return res.status(400).json({ error: 'interview_datetime is required.' });

    const r = await query(
      'UPDATE applications SET interview_datetime=$1, interview_notes=$2, status=$3 WHERE id=$4 RETURNING *',
      [interview_datetime, interview_notes || null, 'shortlisted', req.params.id]
    );
    if (!r.rows[0]) return res.status(404).json({ error: 'Application not found.' });

    const info = await getAppInfo(req.params.id);
    if (info) {
      if (info.pref_email_notifications !== false) notify(sendInterviewInviteEmail, info.email, info.full_name, info.job_title, interview_datetime, interview_notes);

      const when = new Date(interview_datetime).toLocaleString('en-PH', {
        timeZone: 'Asia/Manila',
        dateStyle: 'medium',
        timeStyle: 'short',
      });

      // In-app: applicant
      await createNotification({
        userId: info.user_id,
        type: 'interview_scheduled',
        title: 'Interview scheduled',
        message: `Your interview for ${info.job_title} is set for ${when}.`,
        link: '/my-interviews',
      });

      // In-app: interviewers
      await notifyRoles(['interviewer'], {
        type: 'interview_scheduled',
        title: 'Interview scheduled',
        message: `${info.full_name} · ${info.job_title} · ${when}`,
        link: '/interviews',
        excludeUserId: req.user.id,
      });
    }

    res.json({ application: r.rows[0] });
  } catch (e) {
    next(e);
  }
});

// ---------------------------------------------------------------- EVALUATION
const CRITERIA_KEYS = ['technical', 'communication', 'problem_solving', 'culture_fit'];
const RECOMMENDATIONS = ['hire', 'hold', 'reject'];

function parseRating(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return null;
  const r = Math.round(n);
  return r >= 1 && r <= 100 ? r : null;
}

router.patch('/:id/evaluation', authenticate, authorize('interviewer'), async (req, res, next) => {
  try {
    const { evaluation_rating, evaluation_notes, evaluation_criteria, evaluation_recommendation } = req.body;

    // Per-criterion ratings (optional). Each one must be 1-100.
    let criteria = null;
    if (evaluation_criteria && typeof evaluation_criteria === 'object') {
      criteria = {};
      for (const key of CRITERIA_KEYS) {
        if (evaluation_criteria[key] === undefined || evaluation_criteria[key] === null || evaluation_criteria[key] === '') continue;
        const val = parseRating(evaluation_criteria[key]);
        if (val === null) return res.status(400).json({ error: `Rating for ${key} must be a whole number from 1 to 100.` });
        criteria[key] = val;
      }
      if (Object.keys(criteria).length === 0) criteria = null;
    }

    // Overall rating: use the one sent; otherwise average the criteria.
    let rating = parseRating(evaluation_rating);
    if (rating === null && criteria) {
      const vals = Object.values(criteria);
      rating = Math.round(vals.reduce((a, b) => a + b, 0) / vals.length);
    }
    if (rating === null) {
      return res.status(400).json({ error: 'evaluation_rating is required and must be a whole number from 1 to 100.' });
    }

    let recommendation = null;
    if (evaluation_recommendation) {
      if (!RECOMMENDATIONS.includes(evaluation_recommendation)) {
        return res.status(400).json({ error: `evaluation_recommendation must be one of: ${RECOMMENDATIONS.join(', ')}` });
      }
      recommendation = evaluation_recommendation;
    }

    // evaluation_score (0-10) is still filled in so older screens/exports keep working.
    const legacyScore = Math.round(rating) / 10;

    const r = await query(
      `UPDATE applications SET
         evaluation_rating=$1, evaluation_score=$2, evaluation_notes=$3, evaluation_criteria=$4::jsonb,
         evaluation_recommendation=$5, evaluated_by=$6, evaluated_at=NOW(), status=$7
       WHERE id=$8 RETURNING *`,
      [rating, legacyScore, evaluation_notes || null, criteria ? JSON.stringify(criteria) : null, recommendation, req.user.id, 'interviewed', req.params.id]
    );
    if (!r.rows[0]) return res.status(404).json({ error: 'Application not found.' });

    const info = await getAppInfo(req.params.id);
    if (info) {
      if (info.pref_email_notifications !== false) notify(sendStatusUpdateEmail, info.email, info.full_name, info.job_title, 'interviewed');

      // In-app: applicant
      const n = statusNotification('interviewed', info.job_title);
      await createNotification({ userId: info.user_id, ...n, link: '/applications' });

      // In-app: HR + Hiring Managers can review the evaluation
      await notifyRoles(['hr_manager', 'hiring_manager'], {
        type: 'evaluation_submitted',
        title: 'Evaluation submitted',
        message: `${req.user.full_name} rated ${info.full_name} ${rating}% for ${info.job_title}.`,
        link: `/pipeline?job=${info.job_id}&app=${req.params.id}`,
      });
    }

    res.json({ application: r.rows[0] });
  } catch (e) {
    next(e);
  }
});

// ---------------------------------------------------------------- INTERVIEWS LIST
router.get('/interviews', authenticate, authorize('interviewer', 'hr_manager', 'hiring_manager'), async (req, res, next) => {
  try {
    const r = await query(
      `SELECT a.*, u.full_name AS applicant_name, u.avatar_path AS applicant_avatar_path,
              ev.full_name AS evaluator_name, j.title AS job_title
       FROM applications a
       JOIN applicant_profiles ap ON ap.id = a.applicant_id
       JOIN users u ON u.id = ap.user_id
       JOIN job_postings j ON j.id = a.job_posting_id
       LEFT JOIN users ev ON ev.id = a.evaluated_by
       WHERE a.interview_datetime IS NOT NULL
       ORDER BY a.interview_datetime ASC`
    );
    res.json({ interviews: r.rows });
  } catch (e) {
    next(e);
  }
});

module.exports = router;