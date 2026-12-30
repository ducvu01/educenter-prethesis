# EduCenter: Pre-thesis Project Docs

A management system for an English language centre: course catalogue, class scheduling, enrollment, attendance, promotions and reports.

**Author:** Vũ Đình Đức (ITCSIU23004) · **Advisor:** Prof. Nguyễn Quang Phú · **Deadline:** Sunday 10 January 2027

These nine documents are the contract for the project. Code starts only after they are agreed. If code and docs disagree, fix the docs first, then the code.

## Documents

| # | Document | Answers |
|---|---|---|
| 01 | [Problem and objectives](01-problem-and-objectives.md) | Why does this exist, how do we know it worked? |
| 02 | [Core technical focus](02-core-technical-focus.md) | What is the hard engineering part of the thesis? |
| 03 | [Scope](03-scope.md) | What is in the MVP, what is out? |
| 04 | [Actors and roles](04-actors-and-roles.md) | Who uses it, who may do what? |
| 05 | [Business rules](05-business-rules.md) | What must always be true? |
| 06 | [Data model](06-data-model.md) | What is stored, and which constraints guard it? |
| 07 | [API contract](07-api-contract.md) | How do frontend and backend talk? |
| 08 | [Tech stack](08-tech-stack.md) | What do we build it with, and why? |
| 09 | [Milestones](09-milestones.md) | What is done by when? |

## Decisions already made

| ID | Decision | Date |
|---|---|---|
| D-01 | Backend is Node.js with **TypeScript** (replaces the earlier Golang plan) | 21/11/2026 |
| D-02 | Frontend is **React** with TypeScript | 21/11/2026 |
| D-03 | Deadline is about 10/01/2027, about 7 weeks from the start | 21/11/2026 |
| D-04 | The topic is a self-originated idea, not a system for a real client | 21/11/2026 |
| D-05 | An **AI assistant chat** for Visitors and Students is added as a **Could have** (F-32), with a go or no-go gate at the end of week 4 (doc 09) | 25/11/2026 |

## Assumptions I made so the docs could be written (please confirm or correct)

| ID | Assumption | If wrong |
|---|---|---|
| A-01 | Solo project (confirmed 25/11/2026) | Split the milestones in 09 and the module ownership |
| A-02 | About 15 hours per week available alongside classes (about 100 hours in total). Confirmed 25/11/2026 | Move the cut-line in 03 and 09 |
| A-03 | Students must register an account to enroll (the earlier HTML demo allowed guest enrollment) | Add a guest-checkout flow to 03, 04, 07 |
| A-04 | PostgreSQL as the database | Exclusion constraints in 02 and 06 need a different approach |
| A-05 | Payments are simulated, no real gateway | Out of scope anyway (see 03) |
| A-06 | Three roles only: Admin, Manager, Student. Teachers are data, not users | Add a Teacher role and portal (large) |
| A-07 | Docs, code, commits and API are in English | Translate on request |
| A-08 | The model provider, API key and monthly budget for F-32 are **not decided yet**. The design is provider-agnostic (doc 08). If there is no budget, F-32 is dropped rather than faked | Decide at the week-4 gate |

## Open questions for the advisor

1. **Report format.** Is there a template, required chapters, page limit, and grading rubric for the pre-thesis report? This decides how much of the plan goes to writing.
2. **Demo.** What format and date: live demo, slides, a Q&A?
3. **Evaluation chapter.** The plan includes two experiments in 02 (race condition and schedule conflicts). Is a measured evaluation expected or welcome?
4. **Reuse of earlier work.** The EduCenter concept and a front-end-only HTML prototype were also used in the internship demo and report. Tell the advisor, and confirm that using it as the starting point is acceptable. What counts as new for the thesis: the real backend, the database design, concurrency control, authentication, and tests.
5. **AI assistance.** Check the school's policy on AI tools and disclose how they were used (design discussion, prototype scaffolding).
6. **AI assistant as an extra.** Is a chat assistant for learners welcome as an optional feature (F-32), or would the advisor prefer the focus to stay on the two experiments?

## How these docs change

- Each file has a version line. Edit in a small commit with a message like `docs: change BR-ENR-04 hold to 24h`.
- Changes to 05 (rules), 06 (data model) or 07 (API) must update the other two in the same commit.

## Changelog

| Version | Date | Change |
|---|---|---|
| 0.1 | 21/11/2026 | First draft of docs 01 to 09 |
| 0.2 | 25/11/2026 | AI assistant added as a Could have (F-32): scope (03), permissions (04), rules BR-BOT (05), no new tables (06), `POST /chat` (07), design and config (08), decision gate (09). Use case diagram updated |
| 1.0 | 25/11/2026 | Assumptions A-01 and A-02 confirmed by the author. Schedule in 09 shifted to start Foundation on 25/11 (hours budget about 100). Monorepo skeleton created. Added `INTERNAL_ERROR` to doc 07 |
