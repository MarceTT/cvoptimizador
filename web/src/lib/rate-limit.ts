/**
 * Rate limiting utilities using PostgreSQL rate_limits table.
 *
 * This is a simple database-backed rate limiter suitable for MVP.
 * For production, consider Redis-based rate limiting for better performance.
 */

import { prisma } from "./db";

/**
 * Check if a request is allowed under rate limits.
 *
 * Uses sliding window approach with database storage.
 *
 * @param key - Unique identifier for the rate limit (e.g., "download:user123")
 * @param maxRequests - Maximum requests allowed in the window
 * @param windowSeconds - Time window in seconds
 * @returns true if request is allowed, false if rate limited
 */
export async function checkRateLimit(
  key: string,
  maxRequests: number,
  windowSeconds: number
): Promise<boolean> {
  const now = new Date();
  const windowStart = new Date(now.getTime() - windowSeconds * 1000);

  try {
    // Try to get existing rate limit record
    const record = await prisma.rateLimit.findUnique({
      where: { key },
    });

    if (!record) {
      // No record exists - create one
      await prisma.rateLimit.create({
        data: {
          key,
          count: 1,
          window_start: now,
        },
      });
      return true;
    }

    // Check if the window has expired
    if (record.window_start < windowStart) {
      // Window expired - reset counter
      await prisma.rateLimit.update({
        where: { key },
        data: {
          count: 1,
          window_start: now,
        },
      });
      return true;
    }

    // Window still active - check count
    if (record.count >= maxRequests) {
      return false; // Rate limited
    }

    // Increment counter
    await prisma.rateLimit.update({
      where: { key },
      data: { count: record.count + 1 },
    });

    return true;
  } catch (error) {
    console.error("Rate limit error:", error);
    return true; // Fail open on errors
  }
}

/**
 * Reset rate limit for a key (useful for testing or admin actions)
 */
export async function resetRateLimit(key: string): Promise<void> {
  await prisma.rateLimit.delete({
    where: { key },
  }).catch(() => {
    // Ignore if key doesn't exist
  });
}

/**
 * Clean up expired rate limit records.
 *
 * Call this periodically to prevent table bloat.
 * Records older than 1 hour are considered stale.
 */
export async function cleanupRateLimits(): Promise<number> {
  const cutoff = new Date(Date.now() - 60 * 60 * 1000); // 1 hour ago

  try {
    const result = await prisma.rateLimit.deleteMany({
      where: {
        window_start: { lt: cutoff },
      },
    });

    return result.count;
  } catch (error) {
    console.error("Rate limit cleanup error:", error);
    return 0;
  }
}
