/**
 * Admin Login Rate Limiting
 *
 * Protects the admin login endpoint from brute force attacks.
 * Uses the existing rate_limits table with key format: admin:login:{ip}
 *
 * Limits: 5 attempts per 15 minutes per IP
 */

import { checkRateLimit, resetRateLimit } from "./rate-limit";

// Rate limit configuration for admin login
const ADMIN_LOGIN_MAX_ATTEMPTS = 5;
const ADMIN_LOGIN_WINDOW_SECONDS = 15 * 60; // 15 minutes

/**
 * Build the rate limit key for admin login
 */
function buildAdminLoginKey(ip: string): string {
  return `admin:login:${ip}`;
}

/**
 * Check if admin login is allowed for this IP
 *
 * @param ip - The client IP address
 * @returns Object with allowed flag and retryAfter seconds if rate limited
 */
export async function checkAdminLoginRateLimit(
  ip: string
): Promise<{ allowed: boolean; retryAfter?: number }> {
  const key = buildAdminLoginKey(ip);

  const allowed = await checkRateLimit(
    key,
    ADMIN_LOGIN_MAX_ATTEMPTS,
    ADMIN_LOGIN_WINDOW_SECONDS
  );

  if (!allowed) {
    // Calculate retry-after (worst case: full window)
    return {
      allowed: false,
      retryAfter: ADMIN_LOGIN_WINDOW_SECONDS,
    };
  }

  return { allowed: true };
}

/**
 * Increment the login attempt counter for this IP
 *
 * Note: checkAdminLoginRateLimit already increments the counter,
 * so this is only needed for explicit tracking of failed attempts
 * AFTER the rate limit check.
 *
 * @param ip - The client IP address
 */
export async function incrementAdminLoginAttempt(ip: string): Promise<void> {
  // checkRateLimit already increments, so this is a no-op
  // Kept for API completeness in case we change the implementation
  const key = buildAdminLoginKey(ip);
  await checkRateLimit(key, ADMIN_LOGIN_MAX_ATTEMPTS, ADMIN_LOGIN_WINDOW_SECONDS);
}

/**
 * Clear rate limit on successful login
 *
 * Resets the counter so the user can log in again immediately
 * if they need to (e.g., after logout).
 *
 * @param ip - The client IP address
 */
export async function clearAdminLoginRateLimit(ip: string): Promise<void> {
  const key = buildAdminLoginKey(ip);
  await resetRateLimit(key);
}
