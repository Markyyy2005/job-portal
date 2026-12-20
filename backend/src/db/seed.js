require('dotenv').config();
const bcrypt = require('bcryptjs');
const { query, initSchema, pool } = require('./connection');

async function upsertUser({ full_name, email, password, role }) {
  const existing = await query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rows[0]) return existing.rows[0].id;
  const hash = await bcrypt.hash(password, 10);
  const result = await query(
    `INSERT INTO users (full_name, email, password_hash, role) VALUES ($1,$2,$3,$4) RETURNING id`,
    [full_name, email, hash, role]
  );
  return result.rows[0].id;
}

async function main() {
  await initSchema();
  const hrId = await upsertUser({ full_name: 'Germs', email: 'oplegerms@gmail.com', password: 'quickhrarsp1', role: 'hr_manager' });
  const hmId = await upsertUser({ full_name: 'Rico', email: 'ricobusbuscapua@gmail.com', password: 'quickhrarsp2', role: 'hiring_manager' });
  await upsertUser({ full_name: 'Axel', email: 'jaslenelaride@gmail.com', password: 'quickhrarsp3', role: 'interviewer' });
  const apId = await upsertUser({ full_name: 'Mark', email: 'malnegromarkluiz19@gmail.com', password: 'quickarsp4', role: 'applicant' });

  const profile = await query('SELECT id FROM applicant_profiles WHERE user_id = $1', [apId]);
  if (!profile.rows[0]) {
    await query(
      'INSERT INTO applicant_profiles (user_id, phone, address, summary) VALUES ($1,$2,$3,$4)',
      [apId, '+63 917 000 0000', 'Cebu City, Philippines', 'Full-stack developer with 3 years of experience in React and Node.js.']
    );
  }

  let job = await query('SELECT id FROM job_postings WHERE title = $1', ['Frontend Developer (React)']);
  if (!job.rows[0]) {
    job = await query(
      `INSERT INTO job_postings (title, description, requirements, screening_criteria, status, created_by)
       VALUES ($1,$2,$3,$4::jsonb,$5,$6) RETURNING id`,
      [
        'Frontend Developer (React)',
        'Build and maintain responsive web interfaces for JobPortal client projects.',
        '2+ years experience with React, familiarity with Tailwind CSS, REST APIs, and Git.',
        JSON.stringify([
          { keyword: 'react', weight: 30 }, { keyword: 'javascript', weight: 20 },
          { keyword: 'tailwind', weight: 15 }, { keyword: 'rest api', weight: 15 },
          { keyword: 'git', weight: 10 }, { keyword: 'node', weight: 10 },
        ]),
        'open', hmId
      ]
    );
  }

  console.log('Seed complete.');
  console.log('HR Manager      -> oplegerms@gmail.com / quickhrarsp1');
  console.log('Hiring Manager  -> ricobusbuscapua@gmail.com / quickhrarsp2');
  console.log('Interviewer     -> jaslenelaride@gmail.com / quickhrarsp3');
  console.log('Applicant       -> malnegromarkluiz19@gmail.com / quickarsp4');
  console.log(`Sample job posting id: ${job.rows[0].id}`);
  await pool.end();
}

main().catch(async (err) => {
  console.error(err);
  await pool.end();
  process.exit(1);
});