# EduCenter

```bash
pnpm install
docker compose up -d
cp apps/api/.env.example apps/api/.env        # then change JWT_ACCESS_SECRET
cd apps/api
pnpm exec prisma migrate dev --name init
pnpm exec prisma migrate dev --create-only --name constraints
# paste prisma/constraints.sql into the new migration.sql, then:
pnpm exec prisma migrate dev
pnpm db:seed
pnpm dev
```
Commit `pnpm-lock.yaml` and `prisma/migrations/` after the first run.
