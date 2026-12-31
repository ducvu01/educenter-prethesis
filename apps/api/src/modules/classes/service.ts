// F-06, F-07: open a class, generate its sessions, prevent schedule conflicts.
import type { classSchema } from "@educenter/shared";
import type { z } from "zod";
import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";

type ClassInput = z.infer<typeof classSchema>;
const DAY_MS = 86_400_000;

/** BR-CLS-06: walk forward from the start date, keeping chosen weekdays and skipping holidays. */
async function planSessions(input: ClassInput) {
  const course = await prisma.course.findUniqueOrThrow({ where: { id: input.courseId } });
  if (!course.isPublished) throw new AppError("VALIDATION_ERROR", 422, "Course is not published.");
  const room = await prisma.room.findUniqueOrThrow({ where: { id: input.roomId } });
  if (input.maxLearners > room.capacity) { // BR-CLS-03
    throw new AppError("VALIDATION_ERROR", 422, "Class is larger than the room capacity.");
  }
  const slot = await prisma.timeSlot.findUniqueOrThrow({ where: { id: input.slotId } });
  const holidays = new Set((await prisma.holiday.findMany()).map((h) => h.day.toISOString().slice(0, 10)));

  const sessions: { number: number; teacherId: string; roomId: string; startsAt: Date; endsAt: Date }[] = [];
  for (let t = Date.parse(input.startDate); sessions.length < course.sessionCount; t += DAY_MS) {
    const date = new Date(t);
    const day = date.toISOString().slice(0, 10);
    if (!input.weekdays.includes(date.getUTCDay() || 7) || holidays.has(day)) continue;
    sessions.push({
      number: sessions.length + 1,
      teacherId: input.teacherId,
      roomId: input.roomId,
      // Vietnam has no daylight saving, so a fixed +07:00 offset is safe.
      startsAt: new Date(`${day}T${slot.startTime}:00+07:00`),
      endsAt: new Date(`${day}T${slot.endTime}:00+07:00`),
    });
  }
  return { course, sessions };
}

/** Lists clashes so the user gets a readable message. The DB constraint is the real guard. */
export async function findConflicts(input: ClassInput) {
  const { sessions } = await planSessions(input);
  const clashes = await prisma.session.findMany({
    where: {
      status: "SCHEDULED",
      OR: sessions.map((s) => ({
        startsAt: { lt: s.endsAt },
        endsAt: { gt: s.startsAt },
        OR: [{ teacherId: s.teacherId }, { roomId: s.roomId }],
      })),
    },
    include: { class: true },
  });
  const found = new Map(clashes.map((c) => {
    const type = c.teacherId === input.teacherId ? "TEACHER" : "ROOM";
    return [`${type}:${c.class.code}`, { type, classCode: c.class.code }];
  }));
  return [...found.values()];
}

export async function openClass(input: ClassInput) {
  const conflicts = await findConflicts(input);
  const conflictError = () => new AppError("SCHEDULE_CONFLICT", 409, "This class overlaps an existing one.", { conflicts });
  if (conflicts.length) throw conflictError();

  const { course, sessions } = await planSessions(input);
  const count = await prisma.class.count({ where: { courseId: course.id } });
  try {
    // Nested create: the class and all its sessions are saved in one transaction.
    return await prisma.class.create({
      data: {
        ...input,
        startDate: new Date(input.startDate),
        code: `${course.code}.${String(count + 1).padStart(2, "0")}`,
        sessions: { create: sessions },
      },
      include: { sessions: true },
    });
  } catch (e) {
    // 23P01 = exclusion violation: another request booked the slot after our check.
    if (String(e).includes("23P01")) throw conflictError();
    throw e;
  }
}
