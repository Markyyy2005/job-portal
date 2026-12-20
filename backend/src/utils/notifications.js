const { query } = require('../db/connection');

// In-app notifications. Best-effort: a failure here must never break the real action
// (applying, changing status, scheduling an interview...), so errors are only logged.

async function createNotification({ userId, type, title, message = null, link = null }) {
  if (!userId) return;
  try {
    const pref = await query('SELECT pref_in_app_notifications FROM users WHERE id=$1', [userId]);
    if (pref.rows[0] && pref.rows[0].pref_in_app_notifications === false) return;
    await query(
      'INSERT INTO notifications (user_id, type, title, message, link) VALUES ($1,$2,$3,$4,$5)',
      [userId, type, title, message, link]
    );
  } catch (e) {
    console.error('[notifications] create failed:', e.message);
  }
}

// Send the same notification to every active user that has one of the given roles.
// `excludeUserId` lets you skip the person who triggered the action.
async function notifyRoles(roles, { type, title, message = null, link = null, excludeUserId = null }) {
  try {
    await query(
      `INSERT INTO notifications (user_id, type, title, message, link)
       SELECT id, $2, $3, $4, $5
       FROM users
       WHERE role = ANY($1::text[])
         AND is_active = TRUE
         AND pref_in_app_notifications = TRUE
         AND ($6::int IS NULL OR id <> $6::int)`,
      [roles, type, title, message, link, excludeUserId]
    );
  } catch (e) {
    console.error('[notifications] notifyRoles failed:', e.message);
  }
}

module.exports = { createNotification, notifyRoles };