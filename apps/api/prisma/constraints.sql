-- Rules Prisma cannot express. Paste into an empty migration (see README).
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- BR-CLS-01/02: no overlapping sessions per teacher or room. '[)' allows back-to-back.
ALTER TABLE "Session" ADD CONSTRAINT session_teacher_no_overlap
  EXCLUDE USING gist ("teacherId" WITH =, tstzrange("startsAt", "endsAt", '[)') WITH &&)
  WHERE (status = 'SCHEDULED');
ALTER TABLE "Session" ADD CONSTRAINT session_room_no_overlap
  EXCLUDE USING gist ("roomId" WITH =, tstzrange("startsAt", "endsAt", '[)') WITH &&)
  WHERE (status = 'SCHEDULED');

-- BR-ENR-03: one active enrollment per student per class.
CREATE UNIQUE INDEX enrollment_one_active ON "Enrollment" ("studentId", "classId")
  WHERE status <> 'CANCELLED';

-- BR-CRS-04, BR-CLS-03, BR-PRM-02/03/06
ALTER TABLE "Course" ADD CONSTRAINT course_values CHECK
  ("tuitionVnd" > 0 AND "sessionCount" >= 1 AND "sessionMinutes" >= 30 AND "maxLearners" >= 1);
ALTER TABLE "Class" ADD CONSTRAINT class_seats CHECK
  ("maxLearners" >= 1 AND "seatsTaken" BETWEEN 0 AND "maxLearners");
ALTER TABLE "Promotion" ADD CONSTRAINT promo_values CHECK
  (((type = 'PERCENT' AND value BETWEEN 1 AND 50) OR (type = 'FIXED' AND value > 0))
   AND "endsOn" > "startsOn" AND "usedCount" BETWEEN 0 AND "maxUses");
