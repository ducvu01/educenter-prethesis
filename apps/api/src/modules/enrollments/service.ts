// F-10, F-12: atomic seat reservation, simulated payment, cancellation.
import { randomBytes } from "node:crypto";
import type { PaymentMethod } from "@prisma/client";
import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";

const HOLD_MS = 48 * 60 * 60 * 1000; // BR-ENR-04

export async function enroll(studentId: string, classId: string, key?: string) {
  // F-22: a retried request with the same key returns the first result.
  if (key) {
    const previous = await prisma.enrollment.findFirst({ where: { idempotencyKey: key, studentId } });
    if (previous) return previous;
  }
  try {
    return await prisma.$transaction(async (tx) => {
      // BR-ENR-02: check and claim in ONE statement. PostgreSQL locks the row, so two
      // requests can never both take the last seat.
      const claimed = await tx.$executeRaw`
        UPDATE "Class" c SET "seatsTaken" = c."seatsTaken" + 1,
          status = CASE WHEN c."seatsTaken" + 1 >= c."maxLearners" THEN 'FULL'::"ClassStatus" ELSE c.status END
        FROM "Course" k
        WHERE c.id = ${classId}::uuid AND k.id = c."courseId" AND k."isPublished"
          AND c.status = 'OPEN' AND NOT c."isClosed" AND c."seatsTaken" < c."maxLearners"`;
      if (claimed !== 1) throw new AppError("CLASS_FULL", 409, "This class has no seats left.", { classId });

      const { course } = await tx.class.findUniqueOrThrow({ where: { id: classId }, include: { course: true } });
      // BR-ENR-07/08: the server computes and copies the amounts. A failure here also undoes the seat claim.
      return tx.enrollment.create({
        data: {
          code: `EN${randomBytes(4).toString("hex").toUpperCase()}`,
          studentId, classId,
          tuitionVnd: course.tuitionVnd,
          totalVnd: course.tuitionVnd,
          idempotencyKey: key,
          holdExpiresAt: new Date(Date.now() + HOLD_MS),
        },
      });
    });
  } catch (e) {
    // Partial unique index "enrollment_one_active" (BR-ENR-03)
    if ((e as { code?: string }).code === "P2002") {
      throw new AppError("ALREADY_ENROLLED", 409, "You are already enrolled in this class.");
    }
    throw e;
  }
}

/** BR-PAY-01..03: CASH waits for staff (CONFIRMED); other methods are paid immediately. */
export async function pay(studentId: string, id: string, method: PaymentMethod) {
  return prisma.$transaction(async (tx) => {
    const found = await tx.enrollment.findFirst({ where: { id, studentId } });
    if (!found) throw new AppError("NOT_FOUND", 404, "Enrollment not found.");
    const cash = method === "CASH";
    // Conditional update: a second, parallel payment matches no row.
    const { count } = await tx.enrollment.updateMany({
      where: { id, status: { in: cash ? ["PENDING"] : ["PENDING", "CONFIRMED"] } },
      data: { status: cash ? "CONFIRMED" : "PAID", holdExpiresAt: null },
    });
    if (count !== 1) throw new AppError("INVALID_TRANSITION", 409, "This enrollment cannot be paid.");
    await tx.payment.create({
      data: { enrollmentId: id, method, amountVnd: found.totalVnd, paidAt: cash ? null : new Date() },
    });
    return tx.enrollment.findUniqueOrThrow({ where: { id } });
  });
}

/** BR-ENR-06/09: cancelling releases the seat in the same transaction. */
export async function cancel(user: { id: string; role: string }, id: string) {
  const isStudent = user.role === "STUDENT";
  return prisma.$transaction(async (tx) => {
    const found = await tx.enrollment.findFirst({ where: { id, studentId: isStudent ? user.id : undefined } });
    if (!found) throw new AppError("NOT_FOUND", 404, "Enrollment not found.");
    const { count } = await tx.enrollment.updateMany({
      where: { id, status: { in: isStudent ? ["PENDING"] : ["PENDING", "CONFIRMED", "PAID"] } },
      data: { status: "CANCELLED" },
    });
    if (count !== 1) throw new AppError("INVALID_TRANSITION", 409, "This enrollment cannot be cancelled.");
    await tx.$executeRaw`
      UPDATE "Class" SET "seatsTaken" = "seatsTaken" - 1,
        status = CASE WHEN status = 'FULL' THEN 'OPEN'::"ClassStatus" ELSE status END
      WHERE id = ${found.classId}::uuid`;
    return tx.enrollment.findUniqueOrThrow({ where: { id } });
  });
}
