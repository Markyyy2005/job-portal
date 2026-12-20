const { Pool } = require('pg');
const fs = require('fs');
const path = require('path');

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL is required. Create backend/.env from .env.example.');
}

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.DATABASE_SSL === 'false' ? false : { rejectUnauthorized: false },
  max: Number(process.env.DB_POOL_MAX || 10),
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 30000, // give a sleeping Neon database time to wake up
  keepAlive: true,
});

async function query(text, params = []) {
  return pool.query(text, params);
}

async function initSchema() {
  const schemaPath = path.join(__dirname, 'schema.sql');
  await pool.query(fs.readFileSync(schemaPath, 'utf8'));
}

module.exports = { pool, query, initSchema };