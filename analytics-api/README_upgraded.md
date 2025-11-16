# Analytics API — Production-ready Guide

## Overview
This repository contains an Express.js analytics backend with:
- API key management (id + secret, revoke, expire)
- Event collection with batching
- Analytics endpoints with caching
- Short URL service with click tracking
- Dockerized for local development and production
- CI workflow for tests
- Postman collection for testing

## Local quickstart (Docker)
1. Copy `.env.example` to `.env`
2. Start services:
   ```
   docker-compose up --build -d
   ```
3. Initialize DB:
   ```
   docker-compose exec postgres psql -U postgres -d analytics -f /app/sql/init.sql
   ```
4. Open Swagger: `http://localhost:3000/docs`

## Deploy to Render
1. Create a new Web service using Docker.
2. Link the GitHub repo `samprathireddy/analytics_api`.
3. Set env vars: `DATABASE_URL`, `REDIS_HOST`, `GOOGLE_CLIENT_ID` (optional).
4. Deploy.

## CI
Actions are included at `.github/workflows/ci.yml` to run tests on push.

## Postman
Import `postman_collection.json` into Postman and set `baseUrl` to your deployed URL.

## Notes
- Production keys: use secure storage; rotate keys periodically.
- For high traffic: add a queue (BullMQ / Kafka), batch events into Postgres partitions by day/month.
