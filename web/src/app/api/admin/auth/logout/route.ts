/**
 * Admin Logout API Route
 *
 * POST /api/admin/auth/logout
 *
 * Invalidates the refresh token in DB and clears cookies.
 */

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  getAdminFromCookies,
  clearAdminCookies,
} from "@/lib/admin-auth";

export async function POST() {
  try {
    // Get admin from current token (optional - might be expired)
    const admin = await getAdminFromCookies();

    // If we have a valid admin, clear the refresh token hash
    if (admin?.sub) {
      await prisma.adminUser.update({
        where: { id: admin.sub },
        data: { refresh_token_hash: null },
      }).catch(() => {
        // Ignore if admin doesn't exist
      });
    }

    // Always clear cookies
    await clearAdminCookies();

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("[Admin Logout] Error:", error);

    // Still try to clear cookies on error
    try {
      await clearAdminCookies();
    } catch {
      // Ignore
    }

    return NextResponse.json({ success: true });
  }
}
