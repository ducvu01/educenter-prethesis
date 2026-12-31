// F-03, F-04, F-05, F-09: programs, courses, teachers, rooms and time slots.
import { courseQuerySchema, courseSchema, idSchema, programSchema, roomSchema, teacherSchema } from "@educenter/shared";
import { Prisma } from "@prisma/client";
import { Router } from "express";
import { AppError } from "../../lib/errors";
import { prisma } from "../../lib/prisma";
import { requireAuth, requireRole } from "../../middleware/auth";

const staff = [requireAuth, requireRole("ADMIN", "MANAGER")];
export const catalogueRouter = Router();

/** Translates a database constraint violation into an API error code. */
async function guard<T>(work: PromiseLike<T>, prismaCode: string, code: string): Promise<T> {
  try {
    return await work;
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === prismaCode) {
      throw new AppError(code, 409, "The record conflicts with existing data.");
    }
    throw e;
  }
}

// ---------- Programs ----------
catalogueRouter.get("/programs", async (_req, res) => {
  res.json({ data: await prisma.program.findMany({ orderBy: { name: "asc" } }) });
});
catalogueRouter.post("/programs", ...staff, async (req, res) => {
  res.status(201).json({ data: await prisma.program.create({ data: programSchema.parse(req.body) }) });
});
catalogueRouter.patch("/programs/:id", ...staff, async (req, res) => {
  const where = { id: idSchema.parse(req.params.id) };
  res.json({ data: await prisma.program.update({ where, data: programSchema.partial().parse(req.body) }) });
});
catalogueRouter.delete("/programs/:id", ...staff, async (req, res) => {
  const where = { id: idSchema.parse(req.params.id) };
  await guard(prisma.program.delete({ where }), "P2003", "PROGRAM_IN_USE"); // BR-PRG-02
  res.status(204).end();
});

// ---------- Courses ----------
catalogueRouter.get("/courses", async (req, res) => {
  const { q, programId, level, minPrice, maxPrice, page, pageSize } = courseQuerySchema.parse(req.query);
  const where: Prisma.CourseWhereInput = {
    isPublished: true, // BR-CRS-05
    programId, level,
    tuitionVnd: { gte: minPrice, lte: maxPrice },
    title: q ? { contains: q, mode: "insensitive" } : undefined,
  };
  const [data, total] = await Promise.all([
    prisma.course.findMany({ where, orderBy: { title: "asc" }, skip: (page - 1) * pageSize, take: pageSize }),
    prisma.course.count({ where }),
  ]);
  res.json({ data, meta: { page, pageSize, total } });
});
catalogueRouter.get("/courses/:id", async (req, res) => {
  const course = await prisma.course.findFirst({
    where: { id: idSchema.parse(req.params.id), isPublished: true },
    include: { classes: { where: { status: "OPEN", isClosed: false }, include: { teacher: true, room: true, slot: true } } },
  });
  if (!course) throw new AppError("NOT_FOUND", 404, "Course not found.");
  const classes = course.classes.map((c) => ({ ...c, seatsLeft: c.maxLearners - c.seatsTaken }));
  res.json({ data: { ...course, classes } });
});
catalogueRouter.get("/admin/courses", ...staff, async (_req, res) => {
  res.json({ data: await prisma.course.findMany({ include: { _count: { select: { classes: true } } } }) });
});
catalogueRouter.post("/courses", ...staff, async (req, res) => {
  const data = courseSchema.parse(req.body);
  res.status(201).json({ data: await guard(prisma.course.create({ data }), "P2002", "COURSE_CODE_TAKEN") });
});
catalogueRouter.patch("/courses/:id", ...staff, async (req, res) => {
  const id = idSchema.parse(req.params.id);
  const data = courseSchema.partial().parse(req.body);
  const current = await prisma.course.findUniqueOrThrow({ where: { id } });
  // BR-CRS-02: the code is printed on receipts, so it locks after the first enrollment.
  if (data.code && data.code !== current.code &&
      (await prisma.enrollment.count({ where: { class: { courseId: id } } }))) {
    throw new AppError("LOCKED", 409, "Course code can no longer change.");
  }
  res.json({ data: await guard(prisma.course.update({ where: { id }, data }), "P2002", "COURSE_CODE_TAKEN") });
});
catalogueRouter.delete("/courses/:id", ...staff, async (req, res) => {
  const where = { id: idSchema.parse(req.params.id) };
  await guard(prisma.course.delete({ where }), "P2003", "COURSE_IN_USE"); // BR-CRS-03
  res.status(204).end();
});

// ---------- Teachers, rooms, time slots ----------
catalogueRouter.get("/teachers", ...staff, async (_req, res) => {
  res.json({ data: await prisma.teacher.findMany() });
});
catalogueRouter.post("/teachers", ...staff, async (req, res) => {
  res.status(201).json({ data: await prisma.teacher.create({ data: teacherSchema.parse(req.body) }) });
});
catalogueRouter.get("/rooms", ...staff, async (_req, res) => {
  res.json({ data: await prisma.room.findMany() });
});
catalogueRouter.post("/rooms", ...staff, async (req, res) => {
  res.status(201).json({ data: await prisma.room.create({ data: roomSchema.parse(req.body) }) });
});
catalogueRouter.get("/time-slots", async (_req, res) => {
  res.json({ data: await prisma.timeSlot.findMany({ orderBy: { startTime: "asc" } }) });
});
