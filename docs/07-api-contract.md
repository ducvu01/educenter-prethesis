# 07. API Contract

Version 1.0 · 25/11/2026 · Status: agreed, advisor feedback pending

This document fixes the shape of the API so frontend and backend can be built independently. The machine-readable `openapi.yaml` is generated from the shared Zod schemas in the next step (see doc 08), so the schemas are the single source of truth and this document is the human summary.

## 1. Conventions

| Topic | Decision |
|---|---|
| Base path | `/api/v1` |
| Format | JSON in and out, `camelCase` keys, UTF-8 |
| Auth | `Authorization: Bearer <accessToken>`. Refresh token in an `httpOnly` cookie (AUTH-02) |
| IDs | UUID strings. Human codes (`code`) are separate fields |
| Money | Integer VND (`tuitionVnd`, `totalVnd`) |
| Dates | `date` as `YYYY-MM-DD`, instants as ISO 8601 UTC (`2026-09-16T12:30:00Z`) |
| Pagination | `?page=1&pageSize=20` (max 100). Response `{ "data": [...], "meta": { "page", "pageSize", "total" } }` |
| Sorting and filtering | `?sort=field` or `?sort=-field`, plus named filters per endpoint |
| Success bodies | Single object: `{ "data": {...} }`. List: as above. No body for `204` |
| Idempotency | `Idempotency-Key: <uuid>` header on `POST /enrollments` and `POST /enrollments/:id/payments` |
| Validation | Every request body and query is validated with a Zod schema before reaching a service |
| Versioning | Breaking changes bump `/v2`. Adding fields is not breaking |

### Error format (all errors)

```json
{
  "error": {
    "code": "CLASS_FULL",
    "message": "This class has no seats left.",
    "details": { "classId": "..." }
  }
}
```

`details` carries field errors for `422 VALIDATION_ERROR`: `{ "fields": { "tuitionVnd": "Must be greater than 0" } }`.

### Error codes

| HTTP | Code | When |
|---|---|---|
| 401 | `UNAUTHENTICATED` | Missing, expired or invalid token |
| 403 | `FORBIDDEN` | Role not allowed (doc 04) |
| 403 | `ATTENDANCE_LOCKED` | Admin edits attendance older than 7 days (BR-ATT-02) |
| 404 | `NOT_FOUND` | Missing record, or a record owned by someone else (AUTH-08) |
| 409 | `CLASS_FULL` | No seat left or class not open (BR-ENR-02) |
| 409 | `ALREADY_ENROLLED` | Duplicate active enrollment (BR-ENR-03) |
| 409 | `SCHEDULE_CONFLICT` | Teacher or room overlap (BR-CLS-01, 02). `details.conflicts` lists classes |
| 409 | `COURSE_CODE_TAKEN` | Duplicate course code (BR-CRS-01) |
| 409 | `COURSE_IN_USE`, `PROGRAM_IN_USE`, `PROMOTION_IN_USE` | Delete blocked (BR-CRS-03, BR-PRG-02, BR-PRM-07) |
| 409 | `LOCKED` | Editing a locked field (BR-CRS-02, BR-PRM-07) |
| 409 | `INVALID_TRANSITION` | Status change not allowed (BR-ENR-01, BR-CLS-05) |
| 422 | `VALIDATION_ERROR` | Body or query fails the schema |
| 422 | `PROMO_INVALID` | `details.reason` is one of `DISABLED NOT_STARTED EXPIRED USED_UP MIN_TUITION WRONG_PROGRAM UNKNOWN` |
| 422 | `INVALID_RANGE` | Report dates (BR-RPT-02) |
| 429 | `TOO_MANY_ATTEMPTS` | Login throttle (AUTH-06) |
| 429 | `CHAT_RATE_LIMITED` | Too many assistant messages (BR-BOT-05) |
| 500 | `INTERNAL_ERROR` | Unexpected server error. The message is generic, details go to the log with the request ID, never to the client |
| 503 | `CHAT_UNAVAILABLE` | Model provider failed or timed out (BR-BOT-10) |

## 2. Endpoints

Roles: **V** visitor, **S** student, **A** admin, **M** manager. "A+" means Admin and Manager.

### Auth

| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | `/auth/register` | V | Create a student account. Body: `email, password, fullName, phone` |
| POST | `/auth/login` | V | Returns `{ accessToken, user }` and sets the refresh cookie |
| POST | `/auth/refresh` | cookie | New access token, rotates the refresh token |
| POST | `/auth/logout` | any | Revokes the refresh token |
| GET | `/auth/me` | any logged in | Current user and role |
| POST | `/auth/forgot-password` | V | Sends a reset link (dev mail catcher) |
| POST | `/auth/reset-password` | V | Body: `token, newPassword` |

### Catalogue (public)

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/programs` | V | List programs |
| GET | `/courses` | V | Published courses. Filters: `q, programId, level, schedule (morning, afternoon, evening, weekend), minPrice, maxPrice`, `sort`, pagination |
| GET | `/courses/:id` | V | Detail with syllabus, open classes, `seatsLeft`, teacher and room names |
| GET | `/time-slots` | V | Fixed time slots |

### Catalogue (management)

| Method | Path | Who | Purpose |
|---|---|---|---|
| POST, PATCH, DELETE | `/programs`, `/programs/:id` | A+ | Manage programs |
| GET | `/admin/courses` | A+ | All courses including unpublished, with class and enrollment counts |
| POST, PATCH, DELETE | `/courses`, `/courses/:id` | A+ | Manage courses. `DELETE` returns `COURSE_IN_USE` when blocked. `PATCH { isPublished:false }` is the hide route |
| GET, POST, PATCH | `/teachers`, `/teachers/:id` | A+ | Manage teachers |
| GET, POST, PATCH | `/rooms`, `/rooms/:id` | A+ | Manage rooms |

### Classes and timetable

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/classes` | A+ | Filters: `courseId, teacherId, roomId, status, q`, pagination |
| GET | `/classes/:id` | A+ | Class with `seatsTaken` and the thin flag |
| POST | `/classes` | A+ | Open a class. Body: `courseId, teacherId, roomId, slotId, startDate, weekdays[], maxLearners`. Generates sessions. May return `SCHEDULE_CONFLICT` |
| PATCH | `/classes/:id` | A+ | Edit. Regenerates future sessions (BR-CLS-06) |
| POST | `/classes/check-conflicts` | A+ | Dry run, same body as create. Returns `{ conflicts: [...] }`, never saves |
| POST | `/classes/:id/close` | A+ | Stop new enrollments (BR-CLS-09) |
| POST | `/classes/:id/cancel` | A+ | Cancel class and its enrollments (BR-CLS-07) |
| GET | `/classes/:id/sessions` | A+ | Generated sessions with dates |
| GET | `/timetable` | A+ | `?groupBy=` (`all`, `room` or `teacher`), `id=<uuid>`, `weekStart=YYYY-MM-DD` |

### Enrollment and payment

| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | `/promotions/validate` | S | Body: `code, courseId`. Returns `{ discountVnd, totalVnd }` or `PROMO_INVALID` |
| POST | `/enrollments` | S | Body: `classId, promoCode?`. Atomic seat claim (Focus A). Returns the enrollment with `PENDING` status |
| POST | `/enrollments/:id/payments` | S | Body: `method`. Simulated payment, moves to `PAID` or leaves `CONFIRMED` for cash |
| GET | `/me/enrollments` | S | Own enrollments with class and course |
| POST | `/enrollments/:id/cancel` | S, A+ | Student only while `PENDING` (BR-ENR-09) |
| GET | `/enrollments` | A+ | Filters: `q, from, to, status, classId`, pagination |
| GET | `/enrollments/:id` | S own, A+ | Detail with payments |
| PATCH | `/enrollments/:id/status` | A+ | Body: `{ status }`. Forward moves only |

### Promotions

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/promotions` | A+ | Filters: `q, status, type`, pagination. `status` is derived (Active, Scheduled, Expired, Used up, Disabled) |
| POST, PATCH | `/promotions`, `/promotions/:id` | A+ | Create, edit. Locked fields return `LOCKED` |
| DELETE | `/promotions/:id` | A+ | Only when never used, else `PROMOTION_IN_USE` |

### Attendance

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/classes/:id/sessions/:no/attendance` | A+ | Learners with current marks for one session |
| PUT | `/classes/:id/sessions/:no/attendance` | A+ | Body: `{ records: [{ enrollmentId, status, note? }] }`. Bulk save, one transaction. Late edits: `ATTENDANCE_LOCKED` for Admin |
| GET | `/classes/:id/attendance` | A+ | History matrix, rates and certificate eligibility |
| GET | `/me/attendance` | S | Own attendance per class |

### Students

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/students` | A+ | Filters: `q, isActive, programId, atRisk`, pagination |
| GET | `/students/:id` | A+ | Profile, enrollments, attendance |
| PATCH | `/students/:id/block` | A+ | Body: `{ "blocked": true }` or `{ "blocked": false }` |

### Dashboard, reports, settings

| Method | Path | Who | Purpose |
|---|---|---|---|
| GET | `/dashboard` | A+ | `?days=` (1, 7, 30 or 90): KPIs, daily revenue, revenue by program, recent enrollments, at-risk list, fill rates |
| GET | `/reports/revenue` | A+ | `?from&to&programId`. Add `&format=csv` for export |
| GET | `/reports/enrollments` | A+ | Same parameters |
| GET | `/reports/fill-rate` | A+ | `?programId` |
| GET | `/reports/attendance` | A+ | `?programId` |
| GET | `/holidays` | A+ | List |
| POST, DELETE | `/holidays`, `/holidays/:day` | A+ | Manage |
| GET | `/audit-logs` | M | Filters: `entity, actor, from, to`, pagination |

### Assistant (Could have, F-32)

| Method | Path | Who | Purpose |
|---|---|---|---|
| POST | `/chat` | V, S | Body: `{ "messages": [{ "role": "user", "content": "..." }] }` (1 to 10 messages, the last from the user, each up to 1000 characters). Returns `{ "data": { "reply": "...", "links": [{ "label", "path" }] } }`. Stateless, nothing is stored (BR-BOT-09). The route exists only when `CHAT_ENABLED=true`, otherwise `404` |

## 3. Worked examples

**Enroll, success**

```http
POST /api/v1/enrollments
Authorization: Bearer eyJ...
Idempotency-Key: 6f1f2c1e-3b0a-4d52-9c1e-0a6c8f0d1a11
Content-Type: application/json

{ "classId": "b3a1...", "promoCode": "EARLY25" }
```

```json
{
  "data": {
    "id": "c9d2...",
    "code": "EN5801",
    "status": "PENDING",
    "tuitionVnd": 7200000,
    "discountVnd": 1800000,
    "totalVnd": 5400000,
    "holdExpiresAt": "2026-11-23T05:12:00Z"
  }
}
```

**Enroll, class full**

```http
HTTP/1.1 409 Conflict
```

```json
{ "error": { "code": "CLASS_FULL", "message": "This class has no seats left.", "details": { "classId": "b3a1..." } } }
```

**Create class, conflict**

```json
{
  "error": {
    "code": "SCHEDULE_CONFLICT",
    "message": "This class overlaps an existing one.",
    "details": {
      "conflicts": [
        { "type": "TEACHER", "classCode": "IELTS-65-A01.01", "weekdays": [1, 3, 5], "slot": "19:30 - 21:00" }
      ]
    }
  }
}
```

**Ask the assistant (F-32)**

```json
{ "messages": [{ "role": "user", "content": "Lớp IELTS 6.5 nào còn chỗ buổi tối?" }] }
```

```json
{
  "data": {
    "reply": "IELTS Intensive 6.5 có lớp IELTS-65-A01.02 học Thứ 3, 5, 7 lúc 17:45 - 19:15, khai giảng 21/09/2026 và còn 10 chỗ. Bạn nên xác nhận lại trên trang khóa học trước khi thanh toán.",
    "links": [{ "label": "IELTS Intensive 6.5", "path": "/courses/b3a1..." }]
  }
}
```

## 4. Rules for changing the contract

1. Change the Zod schema in `packages/shared`, regenerate `openapi.yaml`, update this document, in one commit.
2. Frontend uses types inferred from the same schemas, so a contract change fails the build on both sides.
