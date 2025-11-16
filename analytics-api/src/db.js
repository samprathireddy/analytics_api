const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || 'postgresql://postgres:postgres@postgres:5432/analytics'
});

module.exports = {
  query: (text, params) => pool.query(text, params),
  pool
};
