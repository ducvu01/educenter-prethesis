// One shared client, so the app keeps a single connection pool.
import { PrismaClient } from "@prisma/client";
export const prisma = new PrismaClient();
