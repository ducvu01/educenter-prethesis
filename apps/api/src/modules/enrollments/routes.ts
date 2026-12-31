import { enrollSchema, idSchema, paymentSchema } from "@educenter/shared";
import { Router } from "express";
import { prisma } from "../../lib/prisma";
import { requireAuth, requireRole } from "../../middleware/auth";
import * as enrollments from "./service";

const student = [requireAuth, requireRole("STUDENT")];
export const enrollmentRouter = Router();

enrollmentRouter.post("/enrollments", ...student, async (req, res) => {
  const header = req.header("Idempotency-Key");
  const key = header ? idSchema.parse(header) : undefined;
  const { classId } = enrollSchema.parse(req.body);
  res.status(201).json({ data: await enrollments.enroll(req.user!.id, classId, key) });
});
enrollmentRouter.post("/enrollments/:id/payments", ...student, async (req, res) => {
  const { method } = paymentSchema.parse(req.body);
  res.json({ data: await enrollments.pay(req.user!.id, idSchema.parse(req.params.id), method) });
});
enrollmentRouter.post("/enrollments/:id/cancel", requireAuth, async (req, res) => {
  res.json({ data: await enrollments.cancel(req.user!, idSchema.parse(req.params.id)) });
});
enrollmentRouter.get("/me/enrollments", ...student, async (req, res) => {
  res.json({ data: await prisma.enrollment.findMany({
    where: { studentId: req.user!.id }, include: { class: { include: { course: true } } },
  }) });
});
