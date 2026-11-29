import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis;

/**
 * Single shared Prisma client instance across the entire application.
 * Reuses active connection pools to prevent exhaustion and latency spikes.
 */
export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient({
    log: process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}

/**
 * Lightweight DB health check / warmup function to mitigate cold-start delays.
 */
export async function pingDatabase(timeoutMs = 3000) {
  try {
    const pingPromise = prisma.$queryRaw`SELECT 1 as ping`;
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Database ping timeout')), timeoutMs)
    );
    await Promise.race([pingPromise, timeoutPromise]);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export const db = prisma;
export default prisma;
