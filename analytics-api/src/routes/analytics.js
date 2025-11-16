const express = require('express');
const router = express.Router();
const db = require('../db');
const apiKeyAuth = require('../middleware/authApiKey');
const Redis = require('ioredis');
const redis = new Redis({ host: process.env.REDIS_HOST || 'redis' });

// Helper: build multi-row insert for events
function buildMultiInsert(events) {
  const cols = ['app_id','event_name','url','referrer','device','ip_address','user_id','timestamp','metadata'];
  const values = [];
  const placeholders = events.map((e, i) => {
    const idxBase = i * cols.length;
    values.push(
      e.app_id,
      e.event,
      e.url || null,
      e.referrer || null,
      e.device || null,
      e.ipAddress || null,
      e.userId || null,
      e.timestamp || new Date().toISOString(),
      e.metadata || {}
    );
    const ph = cols.map((_, j) => `$${idxBase + j + 1}`);
    return `(${ph.join(',')})`;
  });
  const text = `INSERT INTO events(${cols.join(',')}) VALUES ${placeholders.join(',')}`;
  return { text, values };
}

// POST /api/analytics/collect
// Accepts single event object OR array of events for batching.
router.post('/collect', apiKeyAuth, async (req, res) => {
  let payload = req.body;
  const appId = req.appId;

  try {
    let events = [];
    if (Array.isArray(payload)) {
      events = payload.map(e => ({ ...e, app_id: appId }));
    } else if (payload.events && Array.isArray(payload.events)) {
      events = payload.events.map(e => ({ ...e, app_id: appId }));
    } else {
      events = [{ ...payload, app_id: appId }];
    }

    // Basic validation
    if (!events.length) return res.status(400).json({ error: 'no events provided' });

    // Build multi insert to reduce DB roundtrips
    const { text, values } = buildMultiInsert(events.map(ev => ({
      app_id: ev.app_id,
      event: ev.event || 'event',
      url: ev.url || null,
      referrer: ev.referrer || null,
      device: ev.device || null,
      ipAddress: ev.ipAddress || null,
      userId: ev.userId || null,
      timestamp: ev.timestamp || new Date().toISOString(),
      metadata: ev.metadata || {}
    })));

    await db.query(text, values);

    // Increment per-app counter in Redis
    await redis.incrby(`app:${appId}:events_total`, events.length);

    // Optionally invalidate some caches (simple strategy)
    await redis.del(`summary:${appId}:all::`, `summary:${appId}:all:recent:`).catch(()=>{});

    return res.status(202).json({ ok: true, received: events.length });
  } catch (err) {
    console.error('collect error', err);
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
    const qDevices = `SELECT COALESCE(device,'unknown') as device, COUNT(*)::int as cnt FROM events ${whereClause} GROUP BY device ORDER BY cnt DESC`;

    const [r1, r2] = await Promise.all([
      db.query(qCount, vals),
      db.query(qDevices, vals)
    ]);

    const deviceData = {};
    r2.rows.forEach(r => deviceData[r.device] = r.cnt);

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
  const { userId, limit = 50, offset = 0 } = req.query;
  if (!userId) return res.status(400).json({ error: 'userId required' });
  try {
    const qAgg = `SELECT COUNT(*)::int as total_events,
                      max(ip_address::text) as ip_address
               FROM events WHERE user_id = $1`;
    const rAgg = await db.query(qAgg, [userId]);
    const qRecent = `SELECT event_name, url, referrer, device, timestamp, metadata FROM events WHERE user_id = $1 ORDER BY timestamp DESC LIMIT $2 OFFSET $3`;
    const rRecent = await db.query(qRecent, [userId, parseInt(limit), parseInt(offset)]);

    res.json({
      userId,
      totalEvents: rAgg.rows[0].total_events || 0,
      recentEvents: rRecent.rows,
      ipAddress: rAgg.rows[0].ip_address || null
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server error' });
  }
});

module.exports = router;
