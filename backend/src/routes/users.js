const express = require('express');
const path = require('path');
const fs = require('fs');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const { query } = require('../db/connection');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads', 'avatars');
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) =>
    cb(
      null,
      `${req.user.id}-${Date.now()}${path.extname(file.originalname).toLowerCase()}`
    ),
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) =>
    ['.png', '.jpg', '.jpeg', '.webp'].includes(
      path.extname(file.originalname).toLowerCase()
    )
      ? cb(null, true)
      : cb(new Error('Unsupported file type. Allowed: PNG, JPG, WEBP.')),
});

function removeIfExists(relativePath) {
  if (!relativePath) return;
  const absolute = path.join(__dirname, '..', '..', relativePath);
  fs.unlink(absolute, () => {});
}

// POST /api/users/me/avatar — upload/replace the current user's profile photo (any role)
router.post(
  '/me/avatar',
  authenticate,
  upload.single('avatar'),
  async (req, res, next) => {
    if (!req.file) {
      return res
        .status(400)
        .json({ error: 'No file uploaded (field name must be "avatar").' });
    }
    try {
      const existing = await query(
        'SELECT avatar_path FROM users WHERE id=$1',
        [req.user.id]
      );
      const previousPath = existing.rows[0]?.avatar_path;

      const rel = path.relative(
        path.join(__dirname, '..', '..'),
        req.file.path
      );

      const result = await query(
        'UPDATE users SET avatar_path=$1 WHERE id=$2 RETURNING id, full_name, email, role, avatar_path',
        [rel, req.user.id]
      );

      if (previousPath && previousPath !== rel) {
        removeIfExists(previousPath);
      }

      res.json({ user: result.rows[0] });
    } catch (e) {
      fs.unlink(req.file.path, () => {});
      next(e);
    }
  }
);

// DELETE /api/users/me/avatar — remove the current user's profile photo
router.delete('/me/avatar', authenticate, async (req, res, next) => {
  try {
    const existing = await query(
      'SELECT avatar_path FROM users WHERE id=$1',
      [req.user.id]
    );
    const previousPath = existing.rows[0]?.avatar_path;

    const result = await query(
      'UPDATE users SET avatar_path=NULL WHERE id=$1 RETURNING id, full_name, email, role, avatar_path',
      [req.user.id]
    );

    removeIfExists(previousPath);

    res.json({ user: result.rows[0] });
  } catch (e) {
    next(e);
  }
});

// GET /api/users/me/profile — fetch the current user's generic profile details (any role)
router.get('/me/profile', authenticate, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT id, full_name, email, role, avatar_path, phone, address, summary,
              linkedin_url, skills, work_experience, education,
              date_of_birth, gender, certifications,
              emergency_contact_name, emergency_contact_phone
       FROM users WHERE id=$1`,
      [req.user.id]
    );
    res.json({ profile: result.rows[0] });
  } catch (e) {
    next(e);
  }
});

// PUT /api/users/me/profile — update the current user's generic profile details (any role)
router.put('/me/profile', authenticate, async (req, res, next) => {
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

    const result = await query(
      `UPDATE users SET
         phone=$1, address=$2, summary=$3, linkedin_url=$4,
         skills=$5, work_experience=$6, education=$7,
         date_of_birth=$8, gender=$9, certifications=$10,
         emergency_contact_name=$11, emergency_contact_phone=$12
       WHERE id=$13
       RETURNING id, full_name, email, role, avatar_path, phone, address, summary,
                 linkedin_url, skills, work_experience, education,
                 date_of_birth, gender, certifications,
                 emergency_contact_name, emergency_contact_phone`,
      [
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
        req.user.id,
      ]
    );

    res.json({ profile: result.rows[0] });
  } catch (e) {
    next(e);
  }
});

// PUT /api/users/me/password — change the current user's password (requires current password)
router.put('/me/password', authenticate, async (req, res, next) => {
  try {
    const currentPassword = String(req.body?.currentPassword || '');
    const newPassword = String(req.body?.newPassword || '');
    const confirmPassword = String(req.body?.confirmPassword || '');

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        error: 'currentPassword, newPassword, and confirmPassword are required.',
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'New password must be at least 8 characters.' });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({ error: 'New password and confirm password do not match.' });
    }

    const existing = await query('SELECT password_hash FROM users WHERE id=$1', [req.user.id]);
    const user = existing.rows[0];
    if (!user) {
      return res.status(404).json({ error: 'User not found.' });
    }

    const matches = await bcrypt.compare(currentPassword, user.password_hash);
    if (!matches) {
      return res.status(401).json({ error: 'Current password is incorrect.' });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({ error: 'New password must be different from your current password.' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);
    await query('UPDATE users SET password_hash=$1 WHERE id=$2', [passwordHash, req.user.id]);

    res.json({ message: 'Password updated successfully.' });
  } catch (e) {
    next(e);
  }
});

// GET /api/users/me/preferences — notification preferences + account info (any role)
router.get('/me/preferences', authenticate, async (req, res, next) => {
  try {
    const r = await query(
      'SELECT pref_in_app_notifications, pref_email_notifications, created_at FROM users WHERE id=$1',
      [req.user.id]
    );
    const row = r.rows[0] || {};
    res.json({
      preferences: {
        in_app_notifications: row.pref_in_app_notifications !== false,
        email_notifications: row.pref_email_notifications !== false,
      },
      member_since: row.created_at || null,
    });
  } catch (e) {
    next(e);
  }
});

// PUT /api/users/me/preferences — update notification preferences (any role)
router.put('/me/preferences', authenticate, async (req, res, next) => {
  try {
    const { in_app_notifications, email_notifications } = req.body || {};
    const r = await query(
      `UPDATE users SET
         pref_in_app_notifications = COALESCE($1, pref_in_app_notifications),
         pref_email_notifications  = COALESCE($2, pref_email_notifications)
       WHERE id=$3
       RETURNING pref_in_app_notifications, pref_email_notifications`,
      [
        typeof in_app_notifications === 'boolean' ? in_app_notifications : null,
        typeof email_notifications === 'boolean' ? email_notifications : null,
        req.user.id,
      ]
    );
    const row = r.rows[0];
    res.json({
      preferences: {
        in_app_notifications: row.pref_in_app_notifications,
        email_notifications: row.pref_email_notifications,
      },
    });
  } catch (e) {
    next(e);
  }
});

module.exports = router;