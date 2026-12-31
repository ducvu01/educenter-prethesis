// Builds the Express app without listening, so tests can import it.
import { randomUUID } from "node:crypto";
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import { env } from "./lib/env";
import { AppError } from "./lib/errors";
import { errorHandler } from "./middleware/error-handler";
import { authRouter } from "./modules/auth/routes";
import { catalogueRouter } from "./modules/catalogue/routes";
import { classRouter } from "./modules/classes/routes";
import { enrollmentRouter } from "./modules/enrollments/routes";

export const app = express();

// Request ID on every log line; secrets are removed from logs.
app.use(pinoHttp({
  genReqId: () => randomUUID(),
  redact: ["req.headers.authorization", "req.headers.cookie", 'res.headers["set-cookie"]'],
}));
app.use(helmet());
app.use(cors({ origin: env.WEB_ORIGIN, credentials: true }));
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser());

app.use("/api/v1/auth", authRouter); // auth has its own prefix
app.use("/api/v1", catalogueRouter, classRouter, enrollmentRouter);

app.use(() => { throw new AppError("NOT_FOUND", 404, "Route not found."); });
app.use(errorHandler); // must be last
