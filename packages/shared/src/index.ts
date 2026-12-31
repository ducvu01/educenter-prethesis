// Single source of truth for request shapes, used by both the API and the web app.
import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(72), // bcrypt only reads the first 72 bytes
  fullName: z.string().trim().min(2).max(100),
  phone: z.string().regex(/^0\d{9}$/, "Phone must be 10 digits starting with 0"),
});
export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1).max(72),
});
export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export * from "./domain";
