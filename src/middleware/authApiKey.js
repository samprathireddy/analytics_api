const db = require('../db');
const { compareKey } = require('../utils/key');

// Production: expect headers x-api-key-id and x-api-key
module.exports = async function apiKeyAuth(req, res, next) {
  const keyId = req.header('x-api-key-id');
  const rawKey = req.header('x-api-key');

  if (!keyId || !rawKey) return res.status(401).json({ error: 'x-api-key-id and x-api-key required' });

  try {
    const { rows } = await db.query('SELECT * FROM api_keys WHERE id = $1 LIMIT 1', [keyId]);
    if (!rows.length) return res.status(403).json({ error: 'Invalid API key id' });
    const keyRow = rows[0];
    if (keyRow.revoked) return res.status(403).json({ error: 'API key revoked' });
    if (keyRow.expires_at && new Date(keyRow.expires_at) < new Date()) return res.status(403).json({ error: 'API key expired' });

    const ok = await compareKey(rawKey, keyRow.key_hash);
    if (!ok) return res.status(403).json({ error: 'Invalid API key' });

    req.apiKey = keyRow;
    req.appId = keyRow.app_id;
    return next();
  } catch (err) {
    console.error('auth error', err);
    return res.status(500).json({ error: 'server error' });
  }
};
