/**
 * Admin Token Refresh API Route
 *
 * POST /api/admin/auth/refresh
 *
 * Rotates tokens using the refresh token.
 * Updates the stored hash in DB.
 */

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getRefreshTokenFromCookies,
  verifyRefreshToken,
  signAccessToken,
  signRefreshToken,
  hashRefreshToken,
  setAdminCookies,
  clearAdminCookies,
} from "@/lib/admin-auth";

export async function POST() {
  try {
    // Get refresh token from cookie
    const refreshToken = await getRefreshTokenFromCookies();

    if (!refreshToken) {
      return NextResponse.json(
        { error: "No refresh token" },
        { status: 401 }
      );
    }

    // Verify the token
    let payload;
    try {
      payload = await verifyRefreshToken(refreshToken);
    } catch {
      // Token invalid or expired
      await clearAdminCookies();
      return NextResponse.json(
        { error: "Invalid or expired refresh token" },
        { status: 401 }
      );
    }

    // Find admin and verify token hash matches
    const admin = await prisma.adminUser.findUnique({
      where: { id: payload.sub },
    });

    if (!admin) {
      await clearAdminCookies();
      return NextResponse.json(
        { error: "Admin not found" },
        { status: 401 }
      );
    }

    // Verify the hash matches (prevents reuse of revoked tokens)
    const currentHash = hashRefreshToken(refreshToken);
    if (admin.refresh_token_hash !== currentHash) {
      // Token was revoked or rotated
      await clearAdminCookies();
      return NextResponse.json(
        { error: "Token has been revoked" },
        { status: 401 }
      );
    }

    // Generate new tokens (rotation)
    const newAccessToken = await signAccessToken(admin.id, admin.email);
    const newRefreshToken = await signRefreshToken(admin.id, admin.email);

    // Update hash in DB (invalidates old refresh token)
    await prisma.adminUser.update({
      where: { id: admin.id },
      data: {
        refresh_token_hash: hashRefreshToken(newRefreshToken),
      },
    });

    // Set new cookies
    await setAdminCookies(newAccessToken, newRefreshToken);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Admin Refresh] Error:", error);
    return NextResponse.json(
      { error: "An error occurred" },
      { status: 500 }
    );
  }
}
