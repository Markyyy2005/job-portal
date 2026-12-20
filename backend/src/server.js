require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { initSchema, pool } = require('./db/connection');
const authRoutes = require('./routes/auth');
const userRoutes = require('./routes/users');   
const jobRoutes = require('./routes/jobs');
const applicantRoutes = require('./routes/applicants');
const resumeRoutes = require('./routes/resumes');
const applicationRoutes = require('./routes/applications');
const dashboardRoutes = require('./routes/dashboard');
const notificationRoutes = require('./routes/notifications');
const savedJobRoutes = require('./routes/savedJobs');

const app = express();
app.use(cors({ origin: process.env.CLIENT_ORIGIN || true }));
app.use(express.json());
// Profile photos only. Resumes are NOT exposed here; they go through the authenticated /api/resumes download.
app.use('/uploads/avatars', express.static(path.join(__dirname, '..', 'uploads', 'avatars')));
app.get('/api/health', async (req, res) => {
  try { await pool.query('SELECT 1'); res.json({ status: 'ok', service: 'JobPortal API', database: 'connected' }); }
  catch { res.status(503).json({ status: 'error', service: 'JobPortal API', database: 'unavailable' }); }
});
app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/jobs', jobRoutes);
app.use('/api/applicants', applicantRoutes);
app.use('/api/resumes', resumeRoutes);
app.use('/api/applications', applicationRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/saved-jobs', savedJobRoutes);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found.' }));
app.use((err, req, res, next) => { console.error(err); res.status(err.status || 500).json({ error: err.message || 'Internal server error.' }); });

const PORT = process.env.PORT || 5000;

// Neon (free tier) can be asleep and take a while to wake up, so retry the
// database connection a few times instead of crashing on the first timeout.
const MAX_ATTEMPTS = 8;
const WAIT_MS = 5000;

(async () => {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      await initSchema();
      break;
    } catch (err) {
      console.error(`Database init attempt ${attempt}/${MAX_ATTEMPTS} failed: ${err.message || err.code}`);
      if (attempt === MAX_ATTEMPTS) {
        console.error('Database initialization failed. Giving up.');
        process.exit(1);
      }
      await new Promise((resolve) => setTimeout(resolve, WAIT_MS));
    }
  }
  app.listen(PORT, () => console.log(`JobPortal API listening on http://0.0.0.0:${PORT}`));
})();

process.on('SIGTERM', async () => { await pool.end(); process.exit(0); });