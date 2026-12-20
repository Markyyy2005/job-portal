const express = require('express');
const { query } = require('../db/connection');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// List my latest notifications + unread count
router.get('/', authenticate, async (req, res, next) => {
  try {
    const list = await query(
      `SELECT id, type, title, message, link, is_read, created_at
       FROM notifications
       WHERE user_id = $1
       ORDER BY created_at DESC, id DESC
       LIMIT 30`,
      [req.user.id]
    );
    const count = await query(
      'SELECT COUNT(*)::int AS unread FROM notifications WHERE user_id = $1 AND is_read = FALSE',
      [req.user.id]
    );
    res.json({ notifications: list.rows, unread_count: count.rows[0].unread });
  } catch (e) {
    next(e);
  }
});

// Mark everything as read
router.patch('/read-all', authenticate, async (req, res, next) => {
  try {
    await query('UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE', [req.user.id]);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

// Mark one as read
router.patch('/:id/read', authenticate, async (req, res, next) => {
  try {
    await query('UPDATE notifications SET is_read = TRUE WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

// Delete ALL of my notifications
router.delete('/', authenticate, async (req, res, next) => {
  try {
    await query('DELETE FROM notifications WHERE user_id = $1', [req.user.id]);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

// Delete ONE of my notifications (the user_id check makes sure you can only delete your own)
router.delete('/:id', authenticate, async (req, res, next) => {
  try {
    await query('DELETE FROM notifications WHERE id = $1 AND user_id = $2', [req.params.id, req.user.id]);
    res.json({ ok: true });
  } catch (e) {
    next(e);
  }
});

module.exports = router;