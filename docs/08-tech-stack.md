# 08. Tech Stack

Version 1.0 · 25/11/2026 · Status: agreed, advisor feedback pending

Principles: boring, well-documented tools; one language (TypeScript) end to end; the database does the heavy guarding (doc 02); everything runs with one command.

## 1. Choices

| Layer | Choice | Why | Rejected alternative |
|---|---|---|---|
| Runtime | Node.js, current LTS | Agreed decision D-01 | Go (earlier plan, dropped by agreement) |
| Language | TypeScript, `strict: true` | One language across API and UI, shared types | Plain JavaScript (no compile-time safety) |
| HTTP framework | Express | Smallest learning curve, huge ecosystem, easy to explain in a thesis | NestJS (more structure but heavy for 7 weeks), Fastify (fine, less familiar) |
| Validation | Zod | One schema gives runtime validation and the TypeScript type, shared with the frontend, feeds OpenAPI | Joi, class-validator |
| Database | PostgreSQL | Exclusion constraints, partial indexes, `FILTER`, strong transactions: required by doc 02 | MySQL (no exclusion constraints), SQLite (weak concurrency story) |
| ORM and migrations | Prisma | Typed queries, readable schema, migration history. Raw SQL for the two critical statements | TypeORM (decorator overhead), Drizzle (good, less familiar), raw `pg` only (more boilerplate) |
| Auth | JWT access token plus refresh token cookie, bcrypt hashing | Matches AUTH rules in doc 04 | Sessions in a store (needs Redis), third-party auth (hides what the thesis should show) |
| API docs | OpenAPI generated from Zod (`zod-to-openapi`), served at `/docs` | One source of truth | Hand-written YAML (drifts) |
| Scheduled jobs | `node-cron` inside the API process | Enough for hold expiry and status moves, no extra infrastructure | Redis plus BullMQ (overkill) |
| AI assistant (Could have, F-32) | A provider-agnostic `LlmClient` interface, model tool calling over read-only catalogue services, provider chosen at the week-4 gate (assumption A-08) | Keeps the paid dependency swappable and optional, and lets tests use a fake client | Importing one provider SDK across the codebase, a vector database and embeddings (overkill for a small catalogue) |
| Frontend | React, Vite, TypeScript | Agreed decision D-02. Vite is fast and simple | Next.js (server features not needed), CRA (deprecated) |
| Routing | React Router | Standard | |
| Server state | TanStack Query | Caching, loading and error states, retries, invalidation after mutations | Redux (too much for this app) |
| Forms | React Hook Form with the shared Zod schemas | Same validation on both sides | Formik |
| Styling | Tailwind CSS, design tokens from the prototype (navy `#101c33`, highlighter yellow `#ffd400`, Georgia headlines on learner pages) | Fast, consistent, keeps the prototype's identity | Full component kit (looks generic) |
| Charts | Recharts | Simple line and bar charts | Hand-rolled SVG (the prototype did this, not worth repeating) |
| Tests | Vitest, Supertest for API, Testing Library for key components | One runner for both apps | Jest |
| Containers | Docker Compose: `postgres`, `mailpit` (dev mail), optionally `api` and `web` | `docker compose up` gives a working environment | Local installs (works on my machine) |
| CI | GitHub Actions: lint, type-check, test (Should have F-26) | Catches regressions | |

Exact versions are pinned by the lockfile at project start. This document names tools, not version numbers, so it does not go stale.

## 2. Repository layout (monorepo, pnpm workspaces)

```
educenter/
├── apps/
│   ├── api/                  Express API
│   │   ├── prisma/           schema.prisma, migrations/, seed/
│   │   └── src/
│   │       ├── modules/      auth, catalogue, classes, enrollments, promotions,
│   │       │                 attendance, students, reports, chat*  (routes, service, queries)
│   │       ├── middleware/   auth, role guard, error handler, rate limit
│   │       ├── jobs/         hold expiry, class status mover
│   │       └── app.ts, server.ts
│   └── web/                  React app
│       └── src/ (routes, features, components, api client, styles)
├── packages/
│   └── shared/               Zod schemas, TypeScript types, error codes, constants
├── docs/                     these nine documents plus openapi.yaml
├── docker-compose.yml
└── README.md
```

Rules: `apps/web` and `apps/api` import only from `packages/shared`, never from each other. Business logic lives in `modules/*/service.ts`, not in route handlers. SQL that carries a business rule lives next to its service and is commented with the rule ID. `chat*` exists only if F-32 is built (see section 7).

## 3. Conventions

| Topic | Decision |
|---|---|
| Naming | English everywhere: code, commits, API, DB |
| Git | `main` always works. Short-lived branches `feat/f-10-enroll`. Commit per small step, message `type(scope): summary` (for example `feat(enroll): claim seat atomically`) |
| Lint and format | ESLint and Prettier, run in a pre-commit hook |
| Errors | Services throw typed `AppError(code, status, details)`. One error middleware produces the format in doc 07 |
| Config | Environment variables parsed once with Zod at startup. `.env.example` committed, `.env` never |
| Logging | Structured JSON (`pino`), request ID on every line, never log passwords or tokens |
| Time | Convert to `Asia/Ho_Chi_Minh` only at display. Never store local times |

## 4. Testing strategy

| Level | What | Target |
|---|---|---|
| Rule tests | One or more per business rule in doc 05, against a real PostgreSQL test database (not mocks, because the rules live in the database) | Every rule ID has a test (objective O-6) |
| Constraint tests | Try to violate each exclusion, unique and CHECK constraint directly with SQL | All pass |
| Concurrency tests | Experiments E1 and E2 as repeatable scripts | Results go in the report |
| API tests | Supertest on main flows: register to enroll to pay, open class with conflict, mark attendance | Happy path plus main errors |
| UI tests | A few Testing Library tests on forms (validation messages) | Light |
| End-to-end | Playwright smoke test (Could have F-31) | Optional |
| Benchmark | `bench` seed, time dashboard and revenue report | Under 1 s (O-4) |

A test database is created fresh per run by applying migrations, then seeding `minimal`.

## 5. Security baseline

| Topic | Decision |
|---|---|
| Passwords | bcrypt, never stored or logged in clear |
| Input | Zod on every body and query. Prisma parameterises queries. Raw SQL only with bound parameters |
| Transport | CORS limited to the web origin. `helmet` headers. Cookies `httpOnly`, `SameSite=Lax`, `Secure` in production |
| Abuse | Rate limit on login (AUTH-06) and on register |
| Authorisation | Role middleware on every route plus ownership checks in services (AUTH-07, AUTH-08) |
| Secrets | Only in environment variables, never in git |
| Dependencies | Lockfile committed, `pnpm audit` in CI |

## 6. Known risks in the stack

| Risk | Mitigation |
|---|---|
| Prisma cannot model exclusion constraints or partial indexes | Hand-edited migration SQL, plus tests that fail if the constraint is missing |
| Raw SQL needed for the seat claim | Isolated in one function, covered by E1 |
| Two apps and a shared package slow a solo developer | `pnpm dev` starts both, shared package consumed from source with no build step in development |
| Learning curve of TanStack Query and Prisma | Build one vertical slice (F-04 courses) first and reuse its pattern |

## 7. AI assistant (Could have, F-32)

Built only if the gate in doc 09 passes. Rules are BR-BOT in doc 05.

**Design**

- Module `chat`: route `POST /chat` calls `chat.service`, which talks to a `LlmClient` interface with one method (`complete({ system, messages, tools })`). One thin adapter per provider. Nothing outside the adapter imports a provider SDK.
- Tools, all read-only, backed by the existing catalogue services, arguments validated with Zod: `search_courses(q, programId?, level?, maxPrice?)`, `get_course(courseId)`, `list_open_classes(courseId)`, `get_policies(topic)`. The last one reads a short `policies.md` in the repository (transfer, refund, attendance and certificate rules taken from doc 05).
- Loop: send the messages and tool definitions, run the tools the model asks for (at most 4 per request), return the final text plus `links` to the course pages.
- The system prompt lives in a file under version control and restates the BR-BOT rules.
- Tools read through database views and a **read-only PostgreSQL role**, so even a bug or a prompt injection cannot write or leak private tables.

**Configuration**

| Variable | Purpose |
|---|---|
| `CHAT_ENABLED` | `false` by default. Removes the route and hides the widget (BR-BOT-12) |
| `LLM_API_KEY` | Provider key, server side only, never in the React bundle, never committed |
| `LLM_MODEL` | Model name, so it can be changed without code |
| `CHAT_DAILY_LIMIT` | Global cap on requests per day, stops cost surprises (BR-BOT-05) |
| `CHAT_TIMEOUT_MS` | Defaults to 10000 (BR-BOT-10) |

**Testing**

- Unit and API tests use a **fake `LlmClient`** scripted to call tools, so they are deterministic and free.
- A test proves the tools cannot write (run them under the read-only role and expect a permission error).
- Optional evaluation: about 30 fixed questions (prices, seats, schedules, policies, off-topic, injection attempts) with the expected facts. Run by hand because it calls the paid API. Record fact accuracy and refusal behaviour for the report.

**Risks**

| Risk | Mitigation |
|---|---|
| Cost | Rate limits per IP and per account, daily cap, short answers, small model |
| Wrong answers | Facts only from tool results, links to the source page, confirm-before-paying notice |
| Abuse by anonymous Visitors | IP rate limit, message size limits, tool call limit |
| Provider outage | 10 second timeout, fallback message, feature flag |
| No budget or key | Drop F-32 (first cut-line item), nothing else depends on it |
