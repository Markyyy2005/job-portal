const express = require('express');
const { query } = require('../db/connection');
const { authenticate, authorize } = require('../middleware/auth');
const router = express.Router();

async function getOwnProfile(userId) {
  const r = await query('SELECT * FROM applicant_profiles WHERE user_id=$1', [userId]);
  return r.rows[0];
}

router.get('/me', authenticate, authorize('applicant'), async (req, res, next) => {
  try {
    let profile = await getOwnProfile(req.user.id);
    if (!profile) {
      await query('INSERT INTO applicant_profiles (user_id) VALUES ($1)', [req.user.id]);
      profile = await getOwnProfile(req.user.id);
    }
    res.json({ profile });
  } catch (e) {
    next(e);
  }
});

router.put('/me', authenticate, authorize('applicant'), async (req, res, next) => {
  try {
    const {
      phone,
      address,
      summary,
      linkedin_url,
      skills,
      work_experience,
      education,
      date_of_birth,
      gender,
      certifications,
      emergency_contact_name,
      emergency_contact_phone,
    } = req.body;

    let p = await getOwnProfile(req.user.id);

    if (!p) {
      await query(
        `INSERT INTO applicant_profiles
           (user_id, phone, address, summary, linkedin_url, skills, work_experience, education,
            date_of_birth, gender, certifications, emergency_contact_name, emergency_contact_phone)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)`,
        [
          req.user.id,
          phone || null,
          address || null,
          summary || null,
          linkedin_url || null,
          skills || null,
          work_experience || null,
          education || null,
          date_of_birth || null,
          gender || null,
          certifications || null,
          emergency_contact_name || null,
          emergency_contact_phone || null,
        ]
      );
    } else {
      await query(
        `UPDATE applicant_profiles SET
           phone=$1, address=$2, summary=$3, linkedin_url=$4, skills=$5, work_experience=$6, education=$7,
           date_of_birth=$8, gender=$9, certifications=$10, emergency_contact_name=$11, emergency_contact_phone=$12
         WHERE user_id=$13`,
        [
          phone ?? p.phone,
          address ?? p.address,
          summary ?? p.summary,
          linkedin_url ?? p.linkedin_url,
          skills ?? p.skills,
          work_experience ?? p.work_experience,
          education ?? p.education,
          date_of_birth ?? p.date_of_birth,
          gender ?? p.gender,
          certifications ?? p.certifications,
          emergency_contact_name ?? p.emergency_contact_name,
          emergency_contact_phone ?? p.emergency_contact_phone,
          req.user.id,
        ]
      );
    }

    res.json({ profile: await getOwnProfile(req.user.id) });
  } catch (e) {
    next(e);
  }
});

router.get('/:id', authenticate, authorize('hr_manager', 'hiring_manager', 'interviewer'), async (req, res, next) => {
  try {
    const r = await query(
      `SELECT ap.*, u.full_name, u.email, u.avatar_path FROM applicant_profiles ap JOIN users u ON u.id=ap.user_id WHERE ap.id=$1`,
      [req.params.id]
    );
    if (!r.rows[0]) return res.status(404).json({ error: 'Applicant not found.' });
    const resumes = await query('SELECT * FROM resumes WHERE applicant_id=$1 ORDER BY uploaded_at DESC', [req.params.id]);
    res.json({ profile: r.rows[0], resumes: resumes.rows });
  } catch (e) {
    next(e);
  }
});

module.exports = router;