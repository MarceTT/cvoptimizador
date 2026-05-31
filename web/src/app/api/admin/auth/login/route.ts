/**
 * Admin Login API Route
 *
 * POST /api/admin/auth/login
 *
 * Authenticates admin users with email/password.
 * Returns JWT tokens in HttpOnly cookies.
 */

import { NextRequest, NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  signAccessToken,
  signRefreshToken,
  hashRefreshToken,
  setAdminCookies,
} from "@/lib/admin-auth";
import {
  checkAdminLoginRateLimit,
  clearAdminLoginRateLimit,
} from "@/lib/admin-rate-limit";

const loginSchema = z.object({
  email: z.string().email("Invalid email"),
  password: z.string().min(1, "Password required"),
});

export async function POST(request: NextRequest) {
  try {
    // Get client IP for rate limiting
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim()
      ?? request.headers.get("x-real-ip")
      ?? "unknown";

    // Check rate limit first
    const { allowed, retryAfter } = await checkAdminLoginRateLimit(ip);
    if (!allowed) {
      return NextResponse.json(
        { error: "Too many login attempts. Please try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(retryAfter ?? 900) },
        }
      );
    }

    // Parse and validate body
    const body = await request.json();
    const result = loginSchema.safeParse(body);

    if (!result.success) {
      return NextResponse.json(
        { error: result.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const { email, password } = result.data;

    // Find admin by email
    const admin = await prisma.adminUser.findUnique({
      where: { email },
    });

    if (!admin) {
      // Don't reveal whether email exists
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    // Verify password
    const isValid = await bcrypt.compare(password, admin.password_hash);

    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid credentials" },
        { status: 401 }
      );
    }

    // Clear rate limit on successful login
    await clearAdminLoginRateLimit(ip);

    // Generate tokens
    const accessToken = await signAccessToken(admin.id, admin.email);
    const refreshToken = await signRefreshToken(admin.id, admin.email);

    // Store refresh token hash in DB
    await prisma.adminUser.update({
      where: { id: admin.id },
      data: {
        refresh_token_hash: hashRefreshToken(refreshToken),
        last_login_at: new Date(),
      },
    });

    // Set cookies
    await setAdminCookies(accessToken, refreshToken);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Admin Login] Error:", error);
    return NextResponse.json(
      { error: "An error occurred. Please try again." },
      { status: 500 }
    );
  }
}
