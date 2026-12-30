# 09. Milestones

Version 1.0 · 25/11/2026 · Status: agreed, advisor feedback pending

Deadline: **Sunday 10 January 2027**. The docs took the first days, so Foundation work starts on Wednesday 25 November 2026. That leaves about 6.5 weeks plus a 2-day buffer, about 100 hours at 15 hours per week (assumption A-02).

Method: **vertical slices**. Each week delivers features that work end to end (database, API, UI, tests), not "all the backend first". The report is written alongside the code, not after it.

## 1. Schedule

| Week | Dates | Theme | Deliverables (feature IDs from doc 03) | Done when |
|---|---|---|---|---|
| 0 | 21/11 to 25/11 | Agree the docs | Docs 01 to 09 reviewed, open questions in README sent to the advisor | Docs marked v1.0 |
| 1 | 25/11 to 01/12 | Foundation | Monorepo, Docker Compose, Prisma schema and migrations (including exclusion constraints), `minimal` seed, F-01 auth, F-02 role guard, error format, CI skeleton | A student can register and log in; `403` for the wrong role; constraint tests pass |
| 2 | 02/12 to 08/12 | Catalogue and master data | F-03 programs, F-04 courses, F-05 teachers and rooms, F-09 public catalogue, shared Zod schemas, `openapi.yaml` v1 | Admin manages courses; visitor searches and filters the catalogue; rules BR-CRS and BR-PRG tested |
| 3 | 09/12 to 15/12 | Classes and schedule | F-06 classes, F-07 conflict prevention, F-08 timetable, F-25 holidays | A class generates sessions skipping holidays; a clashing class is refused by the database; **E2 run and recorded** |
| 4 | 16/12 to 22/12 | Enrollment and payment | F-10 enrollment, F-11 promotions apply, F-12 simulated payment, F-13 student portal, F-16 promotions management, F-14 enrollment management | A student enrolls and pays end to end; **E1 run and recorded**; rules BR-ENR, BR-PAY, BR-PRM tested |
| 5 | 23/12 to 29/12 | Attendance, dashboard, reports | F-15 attendance, F-17 dashboard, F-18 reports with CSV, F-19 audit log | At-risk list and revenue match hand-computed values on the `demo` seed; BR-ATT and BR-RPT tested |
| 6 | 30/12 to 03/01 | Harden and complete | Should-haves in cut-line order (F-20 to F-26), then F-32 AI assistant only if the gate in section 6 passes, missing rule tests, `bench` seed and O-4 benchmark, UI polish, `demo` seed, README | Every rule ID has a test; benchmark under 1 s; **code freeze on 03/01**, bug fixes only afterwards |
| 7 | 04/01 to 08/01 | Report and demo | Final report, screenshots, slides, demo script and rehearsal, bug fixes | Report complete; a clean `docker compose up` reproduces the demo |
| Buffer | 09/01 to 10/01 | Slack | Proofreading, submission, last fixes | Submitted before the deadline |

## 2. Report writing plan (alongside the code)

| When | Chapter drafted |
|---|---|
| Week 1 | Introduction, problem and objectives (from doc 01), interview notes |
| Weeks 2 to 3 | Requirements, scope, roles (docs 03, 04), data model (doc 06) |
| Week 3 | Experiment E2 method and results |
| Week 4 | Experiment E1 method and results, design of the seat claim |
| Week 5 | System implementation chapter with screenshots as features land |
| Week 6 | Evaluation: rule-to-test table, benchmark, limitations |
| Week 7 | Conclusion, future work, polish, slides |

The report template from the advisor (open question 1) may reorder this. Ask in week 0.

## 3. Definition of done (every feature)

1. Works end to end in the UI against the real API and database.
2. Its business rules (doc 05) have passing automated tests.
3. Errors show a clear message, not a stack trace or a blank screen.
4. Docs 05, 06 and 07 still match the behaviour.
5. Lint and type-check pass, and the work is committed with a clear message.

## 4. Weekly rhythm

| Day | What |
|---|---|
| Start of week | Pick that week's features, write the tests for their rules first when practical |
| Midweek | Check progress against the table. Behind by more than a day: apply the cut-line (doc 03) |
| End of week | Demo to yourself on the `demo` seed, tag `week-N`, update the report chapter, update the risk table |

## 5. Risk register

| Risk | Likelihood | Impact | Response |
|---|---|---|---|
| Less than 15 hours per week (exams, other courses) | High | High | Apply the cut-line early; protect Must items and the two experiments |
| Exclusion-constraint migration trouble with Prisma | Medium | Medium | Do it in week 1, not week 3, with a test that proves the constraint exists |
| Advisor wants a different report format or focus | Medium | Medium | Ask in week 0; docs are cheap to change before code exists |
| Concurrency experiments are flaky or hard to explain | Medium | Medium | Script them early, keep setup simple (one class, N parallel requests), record raw numbers |
| UI takes longer than the API | High | Medium | Reuse prototype layouts and tokens; use Tailwind; accept plain tables |
| Scope creep from "nice" features | High | High | New idea goes to the Could list in doc 03, never straight into a week |
| AI assistant (F-32) costs more hours or money than planned, or answers wrongly | Medium | Medium | Gate in section 6, feature flag, rate limits and daily cap (doc 08), drop it first if anything slips |
| Data loss or broken environment late | Low | High | Push to a remote repository daily; `docker compose up` rebuilds everything from migrations and seed |

## 6. Decision gate for the AI assistant (F-32, Could have)

**Gate at the end of week 4 (Tuesday 22/12).** Go only if all four hold:

1. Experiment E1 is run and recorded.
2. F-01 to F-14 are done.
3. Provider, API key and monthly budget are settled (assumption A-08).
4. You accept that building F-32 can displace F-24 to F-26 (student management, holidays page, CI) in week 6. A minimal version costs about 10 to 15 hours, plus 3 to 5 for the question-set evaluation.

**Re-check at the start of week 6.** If any of F-15 to F-19 is behind, drop F-32. It is the first item on the cut-line (doc 03).

If the gate fails, nothing else changes: the docs already describe F-32 as optional and no other feature depends on it.

## 7. Next step after approval

Done on 25/11: the repository and the monorepo skeleton. Next: the Prisma schema and the hand-written constraint migration for doc 06, with the constraint tests, before any feature code.
