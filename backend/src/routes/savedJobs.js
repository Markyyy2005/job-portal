const express = require('express');
const { query } = require('../db/connection');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// GET /api/saved-jobs: ids (and save time) of the applicant's bookmarked jobs, newest first.
// The frontend joins these with GET /api/jobs, so job details are formatted in one place only.
router.get('/', authenticate, authorize('applicant'), async (req, res, next) => {
  try {
    const r = await query(
      `SELECT s.job_posting_id, s.created_at AS saved_at
       FROM saved_jobs s
       JOIN job_postings j ON j.id = s.job_posting_id
       WHERE s.user_id = $1
       ORDER BY s.created_at DESC`,
      [req.user.id]
    );
    res.json({ saved: r.rows, job_ids: r.rows.map((x) => x.job_posting_id) });
  } catch (e) {
    next(e);
  }
});

// POST /api/saved-jobs/:jobId: bookmark a job (safe to call twice).
router.post('/:jobId', authenticate, authorize('applicant'), async (req, res, next) => {
  try {
    const jobId = Number(req.params.jobId);
    if (!Number.isInteger(jobId)) return res.status(400).json({ error: 'Invalid job id.' });

    const job = await query('SELECT id FROM job_postings WHERE id=$1', [jobId]);
    if (!job.rows[0]) return res.status(404).json({ error: 'Job not found.' });

    await query(
      'INSERT INTO saved_jobs (user_id, job_posting_id) VALUES ($1,$2) ON CONFLICT (user_id, job_posting_id) DO NOTHING',
      [req.user.id, jobId]
    );
    res.status(201).json({ saved: true });
  } catch (e) {
    next(e);
  }
});

// DELETE /api/saved-jobs/:jobId: remove a bookmark.
router.delete('/:jobId', authenticate, authorize('applicant'), async (req, res, next) => {
  try {
    const jobId = Number(req.params.jobId);
    if (!Number.isInteger(jobId)) return res.status(400).json({ error: 'Invalid job id.' });
    await query('DELETE FROM saved_jobs WHERE user_id=$1 AND job_posting_id=$2', [req.user.id, jobId]);
    res.json({ saved: false });
  } catch (e) {
    next(e);
  }
});

module.exports = router;