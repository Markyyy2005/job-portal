const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const { query } = require('../db/connection');
const { authenticate } = require('../middleware/auth');
const { sendResetCodeEmail } = require('../utils/mailer');

const router = express.Router();

const ALLOWED_ROLES = [
  'hr_manager',
  'hiring_manager',
  'interviewer',
  'applicant',
];

function issueToken(user) {
  return jwt.sign(
    {
      id: user.id,
      role: user.role,
      email: user.email,
      full_name: user.full_name,
    },
    process.env.JWT_SECRET,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '8h',
    }
  );
}

/*
|--------------------------------------------------------------------------
| REGISTER
|--------------------------------------------------------------------------
*/
router.post('/register', async (req, res, next) => {
  try {
    const { full_name, email, password, role } = req.body;

    if (!full_name || !email || !password || !role) {
      return res.status(400).json({
        error: 'full_name, email, password, and role are required.',
      });
    }

    if (!ALLOWED_ROLES.includes(role)) {
      return res.status(400).json({
        error: `role must be one of: ${ALLOWED_ROLES.join(', ')}`,
      });
    }

    if (password.length < 8) {
      return res.status(400).json({
        error: 'password must be at least 8 characters.',
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    const existing = await query(
      'SELECT id FROM users WHERE email = $1',
      [normalizedEmail]
    );

    if (existing.rows[0]) {
      return res.status(409).json({
        error: 'An account with that email already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const result = await query(
      `
      INSERT INTO users
        (full_name, email, password_hash, role)
      VALUES
        ($1, $2, $3, $4)
      RETURNING id, full_name, email, role
      `,
      [full_name.trim(), normalizedEmail, passwordHash, role]
    );

    const user = result.rows[0];

    if (role === 'applicant') {
      await query(
        'INSERT INTO applicant_profiles (user_id) VALUES ($1)',
        [user.id]
      );
    }

    res.status(201).json({
      token: issueToken(user),
      user,
    });
  } catch (error) {
    next(error);
  }
});

/*
|--------------------------------------------------------------------------
| LOGIN
|--------------------------------------------------------------------------
*/
router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    console.log(`[AUTH] Login attempt: ${email || '(empty email)'}`);

    if (!email || !password) {
      return res.status(400).json({
        error: 'Email and password are required.',
      });
    }

    const result = await query(
      `
      SELECT
        id,
        full_name,
        email,
        password_hash,
        role,
        is_active,
        avatar_path
      FROM users
      WHERE email = $1
      LIMIT 1
      `,
      [email]
    );

    const user = result.rows[0];

    if (!user) {
      console.log(`[AUTH] User not found: ${email}`);

      return res.status(401).json({
        error: 'Invalid email or password.',
      });
    }

    if (!user.is_active) {
      console.log(`[AUTH] Inactive account: ${email}`);

      return res.status(403).json({
        error: 'This account is inactive.',
      });
    }

    const passwordMatches = await bcrypt.compare(
      password,
      user.password_hash
    );

    if (!passwordMatches) {
      console.log(`[AUTH] Password mismatch: ${email}`);

      return res.status(401).json({
        error: 'Invalid email or password.',
      });
    }

    const safeUser = {
      id: user.id,
      full_name: user.full_name,
      email: user.email,
      role: user.role,
      avatar_path: user.avatar_path,
    };

    console.log(`[AUTH] Login successful: ${email} (${user.role})`);

    return res.json({
      token: issueToken(user),
      user: safeUser,
    });
  } catch (error) {
    next(error);
  }
});

/*
|--------------------------------------------------------------------------
| SOCIAL LOGIN (Google / Facebook)
|--------------------------------------------------------------------------
| The frontend obtains a token from Google/Facebook, and we VERIFY it
| server-side with the provider before trusting the email. Existing users
| (matched by email) are signed in; new users are created as applicants.
*/
async function findOrCreateSocialUser({ email, name }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();

  if (!normalizedEmail) {
    const err = new Error(
      'Your account did not share an email address. Please use email sign-in instead.'
    );
    err.status = 400;
    throw err;
  }

  const existing = await query(
    `SELECT id, full_name, email, role, is_active, avatar_path
     FROM users WHERE email = $1 LIMIT 1`,
    [normalizedEmail]
  );

  if (existing.rows[0]) {
    const user = existing.rows[0];
    if (!user.is_active) {
      const err = new Error('This account is inactive.');
      err.status = 403;
      throw err;
    }
    return user;
  }

  // Random password nobody knows; the user can set one via "Forgot password".
  const passwordHash = await bcrypt.hash(
    crypto.randomBytes(32).toString('hex'),
    10
  );

  const created = await query(
    `INSERT INTO users (full_name, email, password_hash, role)
     VALUES ($1, $2, $3, 'applicant')
     RETURNING id, full_name, email, role, avatar_path`,
    [(name || normalizedEmail.split('@')[0]).trim(), normalizedEmail, passwordHash]
  );

  const user = created.rows[0];
  await query('INSERT INTO applicant_profiles (user_id) VALUES ($1)', [user.id]);
  return user;
}

function socialResponse(res, user) {
  const safeUser = {
    id: user.id,
    full_name: user.full_name,
    email: user.email,
    role: user.role,
    avatar_path: user.avatar_path || null,
  };
  return res.json({ token: issueToken(user), user: safeUser });
}

router.post('/google', async (req, res, next) => {
  try {
    const credential = String(req.body?.credential || '');
    const clientId = process.env.GOOGLE_CLIENT_ID;

    if (!clientId) {
      return res.status(503).json({ error: 'Google sign-in is not configured on the server.' });
    }
    if (!credential) {
      return res.status(400).json({ error: 'Missing Google credential.' });
    }

    const r = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`
    );
    const info = await r.json().catch(() => ({}));

    if (!r.ok || info.aud !== clientId) {
      return res.status(401).json({ error: 'Google sign-in could not be verified.' });
    }
    if (String(info.email_verified) !== 'true') {
      return res.status(401).json({ error: 'Your Google email is not verified.' });
    }

    const user = await findOrCreateSocialUser({ email: info.email, name: info.name });
    console.log(`[AUTH] Google login successful: ${user.email} (${user.role})`);
    return socialResponse(res, user);
  } catch (error) {
    next(error);
  }
});

router.post('/facebook', async (req, res, next) => {
  try {
    const accessToken = String(req.body?.accessToken || '');
    const appId = process.env.FACEBOOK_APP_ID;
    const appSecret = process.env.FACEBOOK_APP_SECRET;

    if (!appId || !appSecret) {
      return res.status(503).json({ error: 'Facebook sign-in is not configured on the server.' });
    }
    if (!accessToken) {
      return res.status(400).json({ error: 'Missing Facebook access token.' });
    }

    // 1) Make sure the token was issued for OUR app.
    const dbg = await fetch(
      `https://graph.facebook.com/debug_token?input_token=${encodeURIComponent(accessToken)}` +
        `&access_token=${encodeURIComponent(`${appId}|${appSecret}`)}`
    );
    const dbgData = await dbg.json().catch(() => ({}));

    if (!dbg.ok || !dbgData?.data?.is_valid || dbgData.data.app_id !== appId) {
      return res.status(401).json({ error: 'Facebook sign-in could not be verified.' });
    }

    // 2) Read the profile.
    const me = await fetch(
      `https://graph.facebook.com/me?fields=id,name,email&access_token=${encodeURIComponent(accessToken)}`
    );
    const profile = await me.json().catch(() => ({}));

    if (!me.ok || !profile.id) {
      return res.status(401).json({ error: 'Could not read your Facebook profile.' });
    }

    const user = await findOrCreateSocialUser({ email: profile.email, name: profile.name });
    console.log(`[AUTH] Facebook login successful: ${user.email} (${user.role})`);
    return socialResponse(res, user);
  } catch (error) {
    next(error);
  }
});

/*
|--------------------------------------------------------------------------
| FORGOT PASSWORD — step 1: request a code
|--------------------------------------------------------------------------
*/
router.post('/forgot-password', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();

    if (!email) {
      return res.status(400).json({ error: 'Email is required.' });
    }

    const result = await query('SELECT id, email FROM users WHERE email = $1', [email]);
    const user = result.rows[0];

    if (user) {
      const code = String(crypto.randomInt(100000, 1000000)); // 6 digits
      const codeHash = await bcrypt.hash(code, 10);
      const expires = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

      await query(
        'UPDATE users SET reset_code_hash=$1, reset_code_expires=$2, reset_verified=FALSE WHERE id=$3',
        [codeHash, expires, user.id]
      );

      let emailSent = true;
      try {
        await sendResetCodeEmail(user.email, code);
        console.log(`[AUTH] Password reset code sent to ${email}`);
      } catch (mailError) {
        emailSent = false;
        // DEV FALLBACK: if SMTP isn't configured/working yet, log the code
        // to the server console so the flow can still be tested.
        console.warn(
          `[AUTH] Email send failed (${mailError.message}). ` +
          `DEV FALLBACK — reset code for ${email} is: ${code}`
        );
      }

      // In development, also return the code directly. NEVER do this in production.
      if (process.env.NODE_ENV !== 'production') {
        return res.json({
          message: emailSent
            ? 'If that email is registered, a verification code has been sent.'
            : `Email isn't configured yet, so here's your code for testing: ${code}`,
          devCode: emailSent ? undefined : code,
        });
      }
    } else {
      console.log(`[AUTH] Forgot-password requested for unknown email: ${email}`);
    }

    res.json({ message: 'If that email is registered, a verification code has been sent.' });
  } catch (error) {
    next(error);
  }
});

/*
|--------------------------------------------------------------------------
| FORGOT PASSWORD — step 2: verify the code (real-time check)
|--------------------------------------------------------------------------
*/
router.post('/verify-reset-code', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();

    if (!email || !code) {
      return res.status(400).json({ error: 'Email and code are required.' });
    }

    const result = await query(
      'SELECT id, reset_code_hash, reset_code_expires FROM users WHERE email = $1',
      [email]
    );
    const user = result.rows[0];

    if (!user || !user.reset_code_hash || !user.reset_code_expires) {
      return res.status(400).json({ error: 'Invalid or expired code.' });
    }

    if (new Date(user.reset_code_expires) < new Date()) {
      return res.status(400).json({ error: 'This code has expired. Please request a new one.' });
    }

    const matches = await bcrypt.compare(code, user.reset_code_hash);

    if (!matches) {
      return res.status(400).json({ error: 'Invalid or expired code.' });
    }

    await query('UPDATE users SET reset_verified=TRUE WHERE id=$1', [user.id]);

    res.json({ message: 'Code verified.' });
  } catch (error) {
    next(error);
  }
});

/*
|--------------------------------------------------------------------------
| FORGOT PASSWORD — step 3: set a new password
|--------------------------------------------------------------------------
*/
router.post('/reset-password', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!email || !code || !newPassword) {
      return res.status(400).json({ error: 'Email, code, and newPassword are required.' });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    }

    const result = await query(
      'SELECT id, reset_code_hash, reset_code_expires, reset_verified FROM users WHERE email = $1',
      [email]
    );
    const user = result.rows[0];

    if (!user || !user.reset_code_hash || !user.reset_code_expires || !user.reset_verified) {
      return res.status(400).json({ error: 'Please verify your code again before setting a new password.' });
    }

    if (new Date(user.reset_code_expires) < new Date()) {
      return res.status(400).json({ error: 'This code has expired. Please request a new one.' });
    }

    const matches = await bcrypt.compare(code, user.reset_code_hash);

    if (!matches) {
      return res.status(400).json({ error: 'Invalid or expired code.' });
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await query(
      'UPDATE users SET password_hash=$1, reset_code_hash=NULL, reset_code_expires=NULL, reset_verified=FALSE WHERE id=$2',
      [passwordHash, user.id]
    );

    console.log(`[AUTH] Password reset successful: ${email}`);

    res.json({ message: 'Password updated. You can now sign in with your new password.' });
  } catch (error) {
    next(error);
  }
});

/*
|--------------------------------------------------------------------------
| CURRENT USER
|--------------------------------------------------------------------------
*/
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const result = await query(
      `
      SELECT
        id,
        full_name,
        email,
        role,
        avatar_path,
        created_at
      FROM users
      WHERE id = $1
      `,
      [req.user.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({
        error: 'User not found.',
      });
    }

    res.json({
      user: result.rows[0],
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;