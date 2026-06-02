/**
 * Admin Authentication Library
 *
 * JWT-based auth for admin panel, completely separate from NextAuth client auth.
 * Uses jose library for Edge-compatible JWT operations.
 *
 * Token Strategy:
 * - Access tokens: 15 min (for API calls)
 * - Refresh tokens: 7 days (for session persistence)
 * - Both stored in HttpOnly cookies with /admin path restriction
 */

import { SignJWT, jwtVerify, type JWTPayload } from "jose";
import { cookies } from "next/headers";
import { createHash } from "crypto";

// Separate secret for admin tokens (prevents client token confusion)
// Ensure the secret is always a valid string before encoding
const secretString = process.env.ADMIN_JWT_SECRET || "admin-dev-secret-change-in-prod";
const ADMIN_JWT_SECRET = new TextEncoder().encode(secretString);

// Token expiry configuration
const ACCESS_TOKEN_EXPIRY = "15m";
const REFRESH_TOKEN_EXPIRY = "7d";

// Cookie configuration
const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/", // Sent to all routes (APIs are under /api/admin/*)
};

// Cookie names
const ACCESS_TOKEN_COOKIE = "admin_token";
const REFRESH_TOKEN_COOKIE = "admin_refresh_token";

/**
 * Admin token payload structure
 */
export interface AdminTokenPayload extends JWTPayload {
  sub: string; // admin user id
  email: string;
  type: "access" | "refresh";
}

/**
 * Sign an access token (15 min expiry)
 */
export async function signAccessToken(
  adminId: string,
  email: string
): Promise<string> {
  return new SignJWT({
    sub: adminId,
    email,
    type: "access",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(ACCESS_TOKEN_EXPIRY)
    .sign(ADMIN_JWT_SECRET);
}

/**
 * Sign a refresh token (7 days expiry)
 */
export async function signRefreshToken(
  adminId: string,
  email: string
): Promise<string> {
  return new SignJWT({
    sub: adminId,
    email,
    type: "refresh",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(REFRESH_TOKEN_EXPIRY)
    .sign(ADMIN_JWT_SECRET);
}

/**
 * Verify an access token
 * @throws Error if token is invalid or expired
 */
export async function verifyAccessToken(
  token: string
): Promise<AdminTokenPayload> {
  const { payload } = await jwtVerify(token, ADMIN_JWT_SECRET);

  // Validate it's an access token
  if (payload.type !== "access") {
    throw new Error("Invalid token type: expected access token");
  }

  return payload as AdminTokenPayload;
}

/**
 * Verify a refresh token
 * @throws Error if token is invalid or expired
 */
export async function verifyRefreshToken(
  token: string
): Promise<AdminTokenPayload> {
  const { payload } = await jwtVerify(token, ADMIN_JWT_SECRET);

  // Validate it's a refresh token
  if (payload.type !== "refresh") {
    throw new Error("Invalid token type: expected refresh token");
  }

  return payload as AdminTokenPayload;
}

/**
 * Hash a refresh token for secure DB storage (SHA-256)
 *
 * We store only the hash in the database, not the actual token.
 * This prevents token theft if the database is compromised.
 */
export function hashRefreshToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/**
 * Set admin authentication cookies
 *
 * @param accessToken - The JWT access token
 * @param refreshToken - The JWT refresh token
 */
export async function setAdminCookies(
  accessToken: string,
  refreshToken: string
): Promise<void> {
  const cookieStore = await cookies();

  // Access token: 15 min
  cookieStore.set(ACCESS_TOKEN_COOKIE, accessToken, {
    ...COOKIE_OPTIONS,
    maxAge: 15 * 60, // 15 minutes in seconds
  });

  // Refresh token: 7 days
  cookieStore.set(REFRESH_TOKEN_COOKIE, refreshToken, {
    ...COOKIE_OPTIONS,
    maxAge: 7 * 24 * 60 * 60, // 7 days in seconds
  });
}

/**
 * Clear admin authentication cookies (logout)
 * 
 * Clears both current path (/) and legacy path (/admin)
 * to handle cookies created before the path migration.
 */
export async function clearAdminCookies(): Promise<void> {
  const cookieStore = await cookies();

  // Clear current cookies (path: "/")
  cookieStore.delete({
    name: ACCESS_TOKEN_COOKIE,
    path: "/",
  });

  cookieStore.delete({
    name: REFRESH_TOKEN_COOKIE,
    path: "/",
  });

  // Clear legacy cookies (path: "/admin") for migration
  cookieStore.delete({
    name: ACCESS_TOKEN_COOKIE,
    path: "/admin",
  });

  cookieStore.delete({
    name: REFRESH_TOKEN_COOKIE,
    path: "/admin",
  });
}

/**
 * Get admin user info from cookies
 *
 * Returns the admin payload if a valid access token is present,
 * or null if not authenticated.
 */
export async function getAdminFromCookies(): Promise<AdminTokenPayload | null> {
  try {
    const cookieStore = await cookies();
    const accessToken = cookieStore.get(ACCESS_TOKEN_COOKIE)?.value;

    if (!accessToken) {
      return null;
    }

    return await verifyAccessToken(accessToken);
  } catch {
    // Token invalid or expired
    return null;
  }
}

/**
 * Get raw admin access token from cookies
 *
 * Used by API proxies to forward the token to the backend.
 * Returns null if no token is present (does not verify).
 */
export async function getAdminTokenFromCookies(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(ACCESS_TOKEN_COOKIE)?.value ?? null;
}

/**
 * Get refresh token from cookies
 *
 * Used by refresh endpoint to rotate tokens.
 */
export async function getRefreshTokenFromCookies(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(REFRESH_TOKEN_COOKIE)?.value ?? null;
}
