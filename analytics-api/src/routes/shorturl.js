const express = require('express');
const router = express.Router();
const db = require('../db');
const { v4: uuidv4 } = require('uuid');

// Create short URL and return slug
router.post('/api/shorturl', async (req, res) => {
  const { app_id, target_url, slug } = req.body;
  if (!app_id || !target_url) return res.status(400).json({ error: 'app_id and target_url required' });
  const s = slug || Math.random().toString(36).slice(2, 8);
  try {
    await db.query('INSERT INTO short_urls(app_id, slug, target_url) VALUES($1,$2,$3)', [app_id, s, target_url]);
    res.json({ slug: s, url: `/s/${s}` });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server error' });
  }
});

// Redirect route and capture click event
router.get('/s/:slug', async (req, res) => {
  const slug = req.params.slug;
  try {
    const r = await db.query('SELECT * FROM short_urls WHERE slug = $1 LIMIT 1', [slug]);
    if (!r.rows.length) return res.status(404).send('Not found');
    const row = r.rows[0];
    // record event
    const ip = req.ip;
    await db.query(`INSERT INTO events(app_id, event_name, url, referrer, device, ip_address, timestamp, metadata)
                    VALUES($1,$2,$3,$4,$5,$6,$7,$8)`,
      [row.app_id, 'shorturl_click', row.target_url, req.get('Referrer') || null, req.get('User-Agent') || 'unknown', ip, new Date().toISOString(), { slug }]
    );
    return res.redirect(row.target_url);
  } catch (err) {
    console.error(err);
    return res.status(500).send('Server error');
  }
});

module.exports = router;
