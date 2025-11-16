const express = require('express');
const router = express.Router();
const db = require('../db');
const apiKeyAuth = require('../middleware/authApiKey');
const Redis = require('ioredis');
const redis = new Redis({ host: process.env.REDIS_HOST || 'redis' });

// POST /api/analytics/collect
router.post('/collect', apiKeyAuth, async (req, res) => {
  const payload = req.body;
  const appId = req.appId || payload.app_id;
  if (!appId) return res.status(400).json({ error: 'app_id required' });

  try {
    await db.query(
      `INSERT INTO events(app_id, event_name, url, referrer, device, ip_address, user_id, timestamp, metadata)
       VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [appId, payload.event, payload.url, payload.referrer, payload.device, payload.ipAddress, payload.userId || null, payload.timestamp || new Date().toISOString(), payload.metadata || {}]
    );
    await redis.incr(`app:${appId}:events_total`);
    return res.status(202).json({ ok: true });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'server error' });
  }
});

// GET /api/analytics/event-summary
router.get('/event-summary', apiKeyAuth, async (req, res) => {
  const { event, startDate, endDate, app_id } = req.query;
  const effectiveApp = app_id || req.appId;
  const cacheKey = `summary:${effectiveApp || 'all'}:${event || 'all'}:${startDate || ''}:${endDate || ''}`;
  try {
    const cached = await redis.get(cacheKey);
    if (cached) return res.json(JSON.parse(cached));

    const where = [];
    const vals = [];
    if (event) { vals.push(event); where.push(`event_name=$${vals.length}`); }
    if (effectiveApp) { vals.push(effectiveApp); where.push(`app_id=$${vals.length}`); }
    if (startDate) { vals.push(startDate); where.push(`timestamp >= $${vals.length}`); }
    if (endDate) { vals.push(endDate); where.push(`timestamp <= $${vals.length}`); }
    const whereClause = where.length ? 'WHERE ' + where.join(' AND ') : '';

    const qCount = `SELECT COUNT(*)::int as count, COUNT(DISTINCT COALESCE(user_id, ip_address::text))::int as unique_users FROM events ${whereClause}`;
    const qDevices = `SELECT device, COUNT(*)::int as cnt FROM events ${whereClause} GROUP BY device`;

    const [r1, r2] = await Promise.all([
      db.query(qCount, vals),
      db.query(qDevices, vals)
    ]);

    const deviceData = {};
    r2.rows.forEach(r => deviceData[r.device || 'unknown'] = r.cnt);

    const result = {
      event: event || 'all',
      count: r1.rows[0].count,
      uniqueUsers: r1.rows[0].unique_users,
      deviceData
    };

    await redis.set(cacheKey, JSON.stringify(result), 'EX', 60);
    return res.json(result);
  } catch (err) {
    console.error(err);
    return res.status(500).json({ error: 'server error' });
  }
});

// GET /api/analytics/user-stats
router.get('/user-stats', apiKeyAuth, async (req, res) => {
  const { userId } = req.query;
  if (!userId) return res.status(400).json({ error: 'userId required' });
  try {
    const q = `SELECT COUNT(*)::int as total_events,
                      jsonb_agg(metadata) FILTER (WHERE metadata->>'browser' IS NOT NULL) as metas,
                      max(ip_address::text) as ip_address
               FROM events WHERE user_id = $1`;
    const r = await db.query(q, [userId]);
    const row = r.rows[0];
    res.json({
      userId,
      totalEvents: row.total_events || 0,
      deviceDetails: row.metas || [],
      ipAddress: row.ip_address || null
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server error' });
  }
});

module.exports = router;
