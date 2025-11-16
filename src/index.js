const express = require('express');
const helmet = require('helmet');
const bodyParser = require('body-parser');
const authRoutes = require('./routes/auth');
const analyticsRoutes = require('./routes/analytics');
const shortRoutes = require('./routes/shorturl');
const swaggerUi = require('swagger-ui-express');
const swaggerSpec = require('./swagger');
const rateLimit = require('express-rate-limit');
const RedisStore = require('rate-limit-redis');
const Redis = require('ioredis');

const redisClient = new Redis({
  host: process.env.REDIS_HOST || 'redis',
  port: process.env.REDIS_PORT ? parseInt(process.env.REDIS_PORT) : 6379
});

const limiter = rateLimit({
  store: new RedisStore({
    sendCommand: (...args) => redisClient.call(...args)
  }),
  windowMs: 60 * 1000,
  max: 500
});

const app = express();
app.use(helmet());
app.use(bodyParser.json({ limit: '1mb' }));
app.use(limiter);

app.use('/api/auth', authRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/', shortRoutes); // redirect route at GET /s/:slug
app.use('/docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));

app.get('/', (req, res) => res.json({ ok: true }));

if (require.main === module) {
  const port = process.env.PORT || 3000;
  app.listen(port, () => console.log('Listening on', port));
}

module.exports = app;
