# Analytics API (Express) — Full Project

This is a complete, ready-to-run Express.js backend for a Website/Mobile Analytics platform.

## What's included
- API key management with `x-api-key-id` + `x-api-key` flow
- Event ingestion endpoint (`/api/analytics/collect`)
- Analytics endpoints (`/api/analytics/event-summary`, `/api/analytics/user-stats`)
- Short URL creation and redirect with analytics
- Redis caching and rate-limiting
- PostgreSQL schema (sql/init.sql)
- Dockerfile + docker-compose for local dev
- Swagger docs at `/docs`
- Tests (Jest + supertest)
- Scripts to run and instructions

## Quick start (Docker)
1. Copy `.env.example` -> `.env` and edit if needed.
2. `docker-compose up --build -d`
3. Initialize DB schema:
   ```
   docker-compose exec postgres psql -U postgres -d analytics -f /app/sql/init.sql
   ```
4. Open `http://localhost:3000/docs` for API docs.

## Quick start (local)
1. Install Node.js (v18+), Postgres, Redis.
2. `npm install`
3. Setup DB and run `sql/init.sql`.
4. `npm run dev`

## Pushing to GitHub
Create a repo and push:
```bash
git init
git add .
git commit -m "Initial commit - analytics api"
git branch -M main
git remote add origin https://github.com/<your-username>/analytics-api.git
git push -u origin main
```

If you'd like me to push to GitHub for you, provide your GitHub username and confirm you want me to prepare commands or create a repo under your account (I will provide the exact `gh` or web steps).
