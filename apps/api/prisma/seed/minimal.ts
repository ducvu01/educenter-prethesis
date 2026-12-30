// Seeds staff accounts (never self-registered) and time slots. Safe to run twice.
import { PrismaClient, Role } from "@prisma/client";
import bcrypt from "bcrypt";

const prisma = new PrismaClient();
const passwordHash = await bcrypt.hash("ChangeMe123!", 12); // development only

for (const role of [Role.ADMIN, Role.MANAGER]) {
  const email = `${role.toLowerCase()}@educenter.local`;
  await prisma.user.upsert({
    where: { email }, update: {}, create: { email, passwordHash, role, fullName: role },
  });
}
for (const [startTime, endTime] of [["08:00", "09:30"], ["14:00", "15:30"], ["17:45", "19:15"], ["19:30", "21:00"]]) {
  await prisma.timeSlot.upsert({ where: { startTime }, update: {}, create: { startTime, endTime } });
}
await prisma.$disconnect();
