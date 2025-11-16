Railway deployment steps:
1. Create new project on Railway.
2. Add a service -> Deploy from GitHub (connect repo).
3. Add Postgres plugin and Redis plugin.
4. Set env vars DATABASE_URL and REDIS_HOST to the provided plugin URLs.
5. Deploy and run migrations: psql -U ... -d analytics -f sql/init.sql
