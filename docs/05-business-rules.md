# 05. Business Rules

Version 1.0 · 25/11/2026 · Status: agreed, advisor feedback pending

These rules come from the internship report and the HTML prototype, tightened where they were vague. Each rule has an ID, a layer that **guarantees** it, and (later) a test ID.

**Enforcement layers:** **DB** = constraint, index or trigger, cannot be bypassed. **SVC** = backend service logic inside a transaction. **UI** = frontend mirrors the rule for fast feedback only, never the sole guard.

Rule of thumb: anything money-, seat-, or schedule-related must be guaranteed in **DB** or **SVC**.

## Courses (BR-CRS)

| ID | Rule | Layer |
|---|---|---|
| BR-CRS-01 | Course code is unique and matches `PROGRAM-LEVEL-NN` (for example `IELTS-65-A01`). A duplicate returns `409 COURSE_CODE_TAKEN` | DB (unique), SVC (format), UI |
| BR-CRS-02 | The code is locked once any enrollment exists for any class of the course (it is printed on receipts) | SVC |
| BR-CRS-03 | A course can be deleted only when it has no class and no enrollment. Otherwise return `409 COURSE_IN_USE` and offer to unpublish | DB (foreign keys), SVC |
| BR-CRS-04 | Tuition greater than 0; sessions at least 1; session length at least 30 minutes; max learners at least 1 | DB (CHECK), SVC (Zod), UI |
| BR-CRS-05 | Unpublished courses are invisible in the public catalogue and cannot receive new classes or enrollments | SVC |

## Programs (BR-PRG)

| ID | Rule | Layer |
|---|---|---|
| BR-PRG-01 | Program code and name are unique | DB |
| BR-PRG-02 | A program with at least one course cannot be deleted | DB (foreign key), SVC |

## Classes and schedule (BR-CLS)

| ID | Rule | Layer |
|---|---|---|
| BR-CLS-01 | A teacher cannot have two overlapping sessions. Error `409 SCHEDULE_CONFLICT` names the clashing class | **DB** (exclusion constraint), SVC |
| BR-CLS-02 | A room cannot host two overlapping sessions. Same error | **DB** (exclusion constraint), SVC |
| BR-CLS-03 | A class has `max_learners` between 1 and the room capacity. `seats_taken` is always between 0 and `max_learners` | DB (CHECK), SVC |
| BR-CLS-04 | A class is flagged "thin" when it has fewer than 5 enrolled learners within 3 days of its start date. Flag only, no automatic action | SVC (query), UI |
| BR-CLS-05 | Status moves forward only: `OPEN` to `FULL` to `STUDYING` to `COMPLETED`. `CANCELLED` is reachable from `OPEN`, `FULL` and `STUDYING`. `OPEN` and `FULL` switch automatically with seat count. `STUDYING` and `COMPLETED` are set by the Scheduler | SVC |
| BR-CLS-06 | When a class is saved, its sessions are generated from start date, weekly days and the course's session count, skipping every date in `holidays`. Changing days, slot, teacher, room or start date regenerates sessions that have not happened yet | SVC (single transaction) |
| BR-CLS-07 | Cancelling a class cancels all its active enrollments, releases their seats, and marks future sessions `CANCELLED` (which frees the teacher and room). Refunds are handled outside the system | SVC (single transaction) |
| BR-CLS-08 | A class with enrollments cannot shrink below its current `seats_taken` | SVC |
| BR-CLS-09 | Closing a class stops new enrollments but keeps existing ones | SVC |

## Enrollment (BR-ENR)

| ID | Rule | Layer |
|---|---|---|
| BR-ENR-01 | Status moves forward only: `PENDING` to `CONFIRMED` to `PAID` to `STUDYING` to `COMPLETED`. `CANCELLED` is reachable from `PENDING`, `CONFIRMED` and `PAID`. `STUDYING` and `COMPLETED` are set by the Scheduler or by completion rules | SVC |
| BR-ENR-02 | Creating an enrollment claims one seat atomically. If the class is full or not `OPEN`, return `409 CLASS_FULL` and create nothing | **DB** (atomic update, CHECK), SVC |
| BR-ENR-03 | A student has at most one non-cancelled enrollment per class | **DB** (partial unique index) |
| BR-ENR-04 | A `PENDING` enrollment holds its seat for 48 hours. After that the Scheduler cancels it with reason `EXPIRED` and releases the seat (Should have) | SVC, Scheduler |
| BR-ENR-05 | A student cannot enroll in a class whose sessions overlap a non-cancelled class they already have (Should have) | SVC |
| BR-ENR-06 | Cancelling an enrollment releases its seat in the same transaction, and a `FULL` class returns to `OPEN` | **DB/SVC** (transaction) |
| BR-ENR-07 | `total = tuition - discount`, computed on the server from the course and the promotion at enrollment time. Client-sent amounts are ignored | SVC |
| BR-ENR-08 | Tuition and discount are copied onto the enrollment, so later price or promotion edits do not change past receipts | DB (columns), SVC |
| BR-ENR-09 | A student may cancel their own enrollment only while it is `PENDING`. Later cancellations go through staff | SVC |

## Payment (BR-PAY)

| ID | Rule | Layer |
|---|---|---|
| BR-PAY-01 | A payment amount equals the enrollment total. Partial payments are not supported (instalments are a Could have) | SVC |
| BR-PAY-02 | A successful payment moves `PENDING` or `CONFIRMED` to `PAID`. Paying twice with the same `Idempotency-Key` returns the original result | SVC, DB (unique key) |
| BR-PAY-03 | Method `CASH` leaves the enrollment `CONFIRMED` until staff mark it paid | SVC |
| BR-PAY-04 | Revenue means enrollments at `PAID`, `STUDYING` or `COMPLETED`. `PENDING`, `CONFIRMED` and `CANCELLED` never count | SVC (shared query) |

## Promotions (BR-PRM)

| ID | Rule | Layer |
|---|---|---|
| BR-PRM-01 | Code is unique, 4 to 16 letters and digits, stored upper-case, matched case-insensitively | DB, SVC |
| BR-PRM-02 | A percent discount is between 1 and 50. A fixed discount is greater than 0 and never exceeds the tuition | DB (CHECK), SVC |
| BR-PRM-03 | End date is after start date | DB (CHECK), SVC |
| BR-PRM-04 | A code is rejected with `422 PROMO_INVALID` and a specific reason if it is disabled, not yet started, expired, used up, below its minimum tuition, or not valid for the course's program | SVC |
| BR-PRM-05 | One code per enrollment, no stacking | SVC |
| BR-PRM-06 | Using a code increments `used_count` in the same transaction as the enrollment, with a conditional update so `max_uses` cannot be exceeded under concurrency | **DB/SVC** |
| BR-PRM-07 | Once `used_count > 0`, the code, type and value are locked. A used promotion cannot be deleted, only disabled | SVC |

## Attendance (BR-ATT)

| ID | Rule | Layer |
|---|---|---|
| BR-ATT-01 | Attendance can be taken only for a session whose start time has passed | SVC |
| BR-ATT-02 | Admin can correct a record within 7 days of the session. After that only a Manager can, and every change writes an audit log entry (who, when, before, after) | SVC |
| BR-ATT-03 | Attendance rate = (present + late) divided by sessions recorded. Under 80% means at risk, shown on the dashboard and student profile | SVC (SQL aggregate) |
| BR-ATT-04 | A learner under 80% at the end of the course cannot be marked `COMPLETED` and is not eligible for the certificate | SVC |
| BR-ATT-05 | One record per learner per session, and only enrolled learners can be marked | DB (unique, foreign key) |

## Students (BR-STD)

| ID | Rule | Layer |
|---|---|---|
| BR-STD-01 | Blocking a student prevents login and new enrollments only. Classes they already attend are unaffected | SVC |
| BR-STD-02 | Phone is unique per student | DB |

## Reports and dashboard (BR-RPT)

| ID | Rule | Layer |
|---|---|---|
| BR-RPT-01 | Revenue follows BR-PAY-04 everywhere (dashboard, reports, export) | SVC (one shared query) |
| BR-RPT-02 | The end date is not before the start date, and the range is at most 12 months. Otherwise `422 INVALID_RANGE` | SVC, UI |
| BR-RPT-03 | An empty result shows an empty state and disables export | UI |
| BR-RPT-04 | Dashboard and reports are visible to Admin and Manager only | SVC (middleware) |
| BR-RPT-05 | All dates are stored in UTC and displayed in `Asia/Ho_Chi_Minh` | DB, UI |

## AI assistant (BR-BOT), only if F-32 is built

| ID | Rule | Layer |
|---|---|---|
| BR-BOT-01 | The assistant is read-only. Its tools can only read public catalogue and policy data. It cannot enroll, pay, cancel or change any record | **DB** (tools use a read-only database role), SVC |
| BR-BOT-02 | Prices, seats left, schedules and dates in an answer come only from tool results of that same request. If the data is missing, the assistant says it does not know and points to the front desk | SVC (system prompt, tool-only facts), checked by the question set |
| BR-BOT-03 | Tools return only public data: published courses, open classes, seats left, teacher and room names for open classes, centre policies. Never student, enrollment, payment or audit data | SVC, DB (views expose public columns only) |
| BR-BOT-04 | Scope: the centre, its courses, enrollment steps and English-learning choices at the centre. Off-topic requests get a short, polite refusal | SVC (system prompt) |
| BR-BOT-05 | Rate limit: Visitors 10 messages per 10 minutes per IP, logged-in Students 30 per 10 minutes per account, plus a global daily cap (`CHAT_DAILY_LIMIT`). Over the limit returns `429 CHAT_RATE_LIMITED` | SVC (middleware), config |
| BR-BOT-06 | A message is at most 1000 characters, a request carries at most 10 messages, and the last one comes from the user | SVC (Zod), UI |
| BR-BOT-07 | User text is untrusted data: it cannot change the rules above. Every tool argument is validated with Zod like any other request. At most 4 tool calls per request | SVC |
| BR-BOT-08 | The UI labels the assistant as AI, tells users to confirm price and seats on the course page before paying, and links every course the assistant mentions | UI, SVC (links in the response) |
| BR-BOT-09 | Message text is not stored in the database. Logs keep only time, role, tool names, token counts and outcome | SVC |
| BR-BOT-10 | If the model provider fails or takes more than 10 seconds, return `503 CHAT_UNAVAILABLE`. The widget shows a fallback message with the centre's contact details. The rest of the system is unaffected | SVC, UI |
| BR-BOT-11 | The assistant replies in the language the user writes in (Vietnamese or English) | SVC (system prompt) |
| BR-BOT-12 | `CHAT_ENABLED=false` (the default) removes the route and hides the widget | config, UI |

## Differences from the internship report

| Report said | Now | Why |
|---|---|---|
| Cancelled reachable from any state | Not from `COMPLETED` or `CANCELLED` | A finished class cannot be cancelled |
| Room capacity was a warning in the prototype | Hard rule BR-CLS-03 | Cheap to enforce, avoids invalid data |
| Seat shortage checked in the browser | Atomic server-side claim BR-ENR-02 | This is the thesis focus |
| Guest enrollment | Registered students | Needed for portal, security and ownership checks (BR in doc 04) |
