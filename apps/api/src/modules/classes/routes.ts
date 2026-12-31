import { classSchema, idSchema } from "@educenter/shared";
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { requireAuth, requireRole } from "../../middleware/auth";
import { findConflicts, openClass } from "./service";

const staff = [requireAuth, requireRole("ADMIN", "MANAGER")];
export const classRouter = Router();

classRouter.get("/classes", ...staff, async (_req, res) => {
  res.json({ data: await prisma.class.findMany({ include: { course: true, teacher: true, room: true, slot: true } }) });
});
classRouter.post("/classes", ...staff, async (req, res) => {
  res.status(201).json({ data: await openClass(classSchema.parse(req.body)) });
});
classRouter.post("/classes/check-conflicts", ...staff, async (req, res) => {
  res.json({ data: { conflicts: await findConflicts(classSchema.parse(req.body)) } });
});
classRouter.get("/classes/:id/sessions", ...staff, async (req, res) => {
  const classId = idSchema.parse(req.params.id);
  res.json({ data: await prisma.session.findMany({ where: { classId }, orderBy: { number: "asc" } }) });
});
