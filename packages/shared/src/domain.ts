// Request schemas for catalogue, classes and enrollment (doc 07).
import { z } from "zod";

const id = z.string().uuid();
const positive = z.number().int().positive();

export const idSchema = id;
export const programSchema = z.object({ code: z.string().trim().min(2), name: z.string().trim().min(2) });
export const teacherSchema = z.object({ fullName: z.string().trim().min(2) });
export const roomSchema = z.object({ name: z.string().trim().min(1), capacity: positive });
export const courseSchema = z.object({
  code: z.string().regex(/^[A-Z]+-[A-Z0-9]+-[A-Z0-9]+$/, "Use PROGRAM-LEVEL-NN"), // BR-CRS-01
  programId: id,
  title: z.string().trim().min(2),
  level: z.string().trim().min(1),
  syllabus: z.string().optional(),
  tuitionVnd: positive,
  sessionCount: positive,
  sessionMinutes: z.number().int().min(30), // BR-CRS-04
  maxLearners: positive,
  isPublished: z.boolean().optional(),
});
export const courseQuerySchema = z.object({
  q: z.string().optional(),
  programId: id.optional(),
  level: z.string().optional(),
  minPrice: z.coerce.number().int().optional(),
  maxPrice: z.coerce.number().int().optional(),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
});
export const classSchema = z.object({
  courseId: id, teacherId: id, roomId: id, slotId: id,
  startDate: z.string().date(),
  weekdays: z.array(z.number().int().min(1).max(7)).min(1), // 1 = Monday ... 7 = Sunday
  maxLearners: positive,
});
export const enrollSchema = z.object({ classId: id });
export const paymentSchema = z.object({ method: z.enum(["CASH", "BANK_TRANSFER", "CARD", "E_WALLET"]) });
