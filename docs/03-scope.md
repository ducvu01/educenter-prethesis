# 03. Scope

Version 1.0 · 25/11/2026 · Status: agreed, advisor feedback pending

Budget: about 100 hours (assumption A-02). The scope is sized to fit, with an explicit cut-line so that running late means dropping the lowest items, not rushing everything.

## 1. Feature list (MoSCoW)

Feature IDs (F-xx) are used in milestones (doc 09) and test names.

### Must have: the thesis fails without these

| ID | Feature | Notes |
|---|---|---|
| F-01 | Register, log in, log out, current user | Student self-registers; Admin and Manager are seeded |
| F-02 | Role-based access control | Matrix in doc 04 |
| F-03 | Programs: list, create, edit, delete | Delete blocked while courses exist |
| F-04 | Courses: list, search, create, edit, delete or hide | Code format, uniqueness, locking (BR-CRS) |
| F-05 | Teachers and rooms: list, create, edit | Time slots seeded, not editable |
| F-06 | Classes: open, edit, close, cancel | Includes session generation (BR-CLS-06) |
| F-07 | Schedule conflict prevention | Focus B, experiment E2 |
| F-08 | Weekly timetable by room or by teacher | Read-only grid |
| F-09 | Public catalogue: search, filter, sort, course detail with open classes and seats left | No login needed to browse |
| F-10 | Enrollment with atomic seat reservation | Focus A, experiment E1 |
| F-11 | Promotion codes: validate and apply at checkout | Rules BR-PRM |
| F-12 | Simulated payment | Marks enrollment Paid; methods are labels only |
| F-13 | Student portal: my enrollments, my timetable, my attendance | |
| F-14 | Enrollment management: list, filter, move status, cancel | Cancel releases the seat |
| F-15 | Attendance: mark a session, history matrix, 80% rule | Rules BR-ATT |
| F-16 | Promotions management: list, create, edit, disable, delete | Locked once used |
| F-17 | Dashboard: KPIs, revenue chart, at-risk list, fill rate | |
| F-18 | Reports: revenue, enrollments, fill rate, attendance, with CSV export | Date-range rules BR-RPT |
| F-19 | Audit log for sensitive edits | Late attendance edits at minimum |

### Should have: planned, first to slip if late

| ID | Feature |
|---|---|
| F-20 | Forgot and reset password (reset link printed to a dev mail catcher such as Mailpit, no real email) |
| F-21 | Pending-enrollment hold with expiry and a scheduled job that releases the seat (BR-ENR-04) |
| F-22 | `Idempotency-Key` on `POST /enrollments` |
| F-23 | Reject enrollment into a class that overlaps another class the student already has (BR-ENR-05) |
| F-24 | Student management: list, profile, block or unblock |
| F-25 | Holidays settings page (BR-CLS-06 reads this table) |
| F-26 | CI: lint, type-check and tests on every push |

### Could have: only if everything above is done

| ID | Feature |
|---|---|
| F-27 | Waitlist for full classes |
| F-28 | Two-instalment payment |
| F-29 | In-app notifications |
| F-30 | Deployed demo (Render, Railway or a VPS) |
| F-31 | Playwright end-to-end smoke tests |
| F-32 | AI assistant chat for Visitors and Students: answers questions about courses, tuition, open classes, seats left and centre policies from existing data. Read-only, replies in the user's language (Vietnamese or English). Rules BR-BOT, gate in doc 09 |

### Won't have (this thesis)

Real payment gateway, refunds workflow, SMS or real email delivery, teacher login and portal, mobile app, multi-centre or multi-tenant, certificate PDF generation, lesson content or homework, i18n beyond English UI labels, assistant actions (enrolling, paying or changing data for a user), assistant answers about a user's personal data, storing chat history.

## 2. Cut-line

If a milestone slips, drop in this order and tell the advisor:

1. All Could items (F-27 to F-32)
2. F-26, then F-25, then F-24 (CI, holidays page, student management)
3. F-23, then F-22 (overlap check, idempotency key)
4. F-21, then F-20 (hold expiry, password reset)
5. Never cut: any Must item, and the two experiments E1 and E2

## 3. What changes from the internship HTML prototype

The prototype (18 static pages, data in `localStorage`) is a **UI reference**, not code to port.

| Prototype | Thesis version |
|---|---|
| Data in browser storage | PostgreSQL behind a REST API |
| Guest enrollment by phone | Registered student accounts (A-03) |
| Fake admin login, one hard-coded user | Hashed passwords, JWT, roles, audit log |
| Rules enforced in browser JavaScript | Rules enforced in the database and service layer, UI only mirrors them |
| Conflict check in a function | Exclusion constraints plus dry-run endpoint |
| Seat count recalculated on the client | Atomic server-side reservation |
| No tests | Rule tests, concurrency tests, two experiments |
| Plain HTML, CSS, JS | React and TypeScript, with design tokens (navy and yellow) carried over |

## 4. Screens (React)

Learner: Home, Catalogue, Course detail, Enroll and Checkout (one flow), My classes, Login and Register. A floating chat button on learner pages opens the assistant (F-32, if built).
Admin: Login, Dashboard, Courses, Programs, Classes, Timetable, Attendance, Enrollments, Students, Promotions, Reports and Export.

Screens map to F-xx as in the table above. The prototype's 23 report figures remain the screenshot checklist for later.
