import { PrismaClient } from '@prisma/client';

declare global {
  var __rootPrisma: PrismaClient | undefined;
}

export const prisma = globalThis.__rootPrisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalThis.__rootPrisma = prisma;
}
