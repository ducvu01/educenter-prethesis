import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";
import { AppError } from "../lib/errors";

// The one place that writes error responses. Express 5 forwards async errors here.
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof ZodError) {
    const fields = Object.fromEntries(err.issues.map((i) => [i.path.join("."), i.message]));
    err = new AppError("VALIDATION_ERROR", 422, "Invalid input.", { fields });
  }
  // body-parser marks malformed JSON with this type
  if (err?.type === "entity.parse.failed") {
    err = new AppError("VALIDATION_ERROR", 422, "Body is not valid JSON.");
  }
  // Prisma: P2025 = record not found, P2002 = unique value already used.
  if (err?.code === "P2025") err = new AppError("NOT_FOUND", 404, "Record not found.");
  if (err?.code === "P2002") err = new AppError("VALIDATION_ERROR", 422, "This value is already used.");
  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    return;
  }
  req.log.error({ err }, "unhandled error"); // details stay in the log, never sent to clients
  res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong." } });
};
