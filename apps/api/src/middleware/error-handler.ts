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
  if (err instanceof AppError) {
    res.status(err.status).json({ error: { code: err.code, message: err.message, details: err.details } });
    return;
  }
  req.log.error({ err }, "unhandled error"); // details stay in the log, never sent to clients
  res.status(500).json({ error: { code: "INTERNAL_ERROR", message: "Something went wrong." } });
};
