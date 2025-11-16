const express = require('express');
const router = express.Router();
const db = require('../db');
const { generateRawKey, hashKey } = require('../utils/key');
const { OAuth2Client } = require('google-auth-library');

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID || '');

async function verifyGoogleIdToken(idToken) {
  if (!idToken || !process.env.GOOGLE_CLIENT_ID) return false;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID
    });
    const payload = ticket.getPayload();
    return payload;
  } catch (e) {
    console.warn('google token verify failed', e.message);
    return false;
  }
}

// Register app and generate API key
router.post('/register', async (req, res) => {
  const { name, domain, googleIdToken } = req.body;
  try {
    const verified = await verifyGoogleIdToken(googleIdToken);
    if (!verified) return res.status(401).json({ error: 'Google verification failed' });

    const { rows } = await db.query('INSERT INTO apps(name, domain) VALUES($1,$2) RETURNING *', [name, domain]);
    const app = rows[0];

    const rawKey = generateRawKey();
    const keyHash = await hashKey(rawKey);
    const r = await db.query('INSERT INTO api_keys(app_id, key_hash) VALUES($1,$2) RETURNING id', [app.id, keyHash]);

    res.json({
      app,
      apiKey: {
        id: r.rows[0].id,
        key: rawKey
      }
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server error' });
  }
});

// Get keys for an app (for owner workflows — here public for simplicity)
router.get('/api-keys', async (req, res) => {
  const { app_id } = req.query;
  if (!app_id) return res.status(400).json({ error: 'app_id required' });
  try {
    const r = await db.query('SELECT id, created_at, expires_at, revoked, metadata FROM api_keys WHERE app_id = $1', [app_id]);
    res.json({ keys: r.rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server error' });
  }
});

// Revoke a key
router.post('/revoke', async (req, res) => {
  const { api_key_id } = req.body;
  if (!api_key_id) return res.status(400).json({ error: 'api_key_id required' });
  try {
    await db.query('UPDATE api_keys SET revoked = true WHERE id = $1', [api_key_id]);
    res.json({ ok: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server error' });
  }
});

// Regenerate: revoke and create new
router.post('/regenerate', async (req, res) => {
  const { api_key_id } = req.body;
  if (!api_key_id) return res.status(400).json({ error: 'api_key_id required' });
  try {
    const { rows } = await db.query('SELECT app_id FROM api_keys WHERE id = $1', [api_key_id]);
    if (!rows.length) return res.status(404).json({ error: 'key not found' });
    const appId = rows[0].app_id;
    await db.query('UPDATE api_keys SET revoked = true WHERE id = $1', [api_key_id]);

    const rawKey = generateRawKey();
    const keyHash = await hashKey(rawKey);
    const r = await db.query('INSERT INTO api_keys(app_id, key_hash) VALUES($1,$2) RETURNING id', [appId, keyHash]);
    res.json({ id: r.rows[0].id, key: rawKey });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server error' });
  }
});

module.exports = router;
