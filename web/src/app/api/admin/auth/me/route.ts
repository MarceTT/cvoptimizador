/**
 * Admin Me API Route
 *
 * GET /api/admin/auth/me
 *
 * Returns the current admin user from cookies.
 * Used by useAdminAuth hook to check authentication state.
 */

import { NextResponse } from "next/server";
import { getAdminFromCookies } from "@/lib/admin-auth";

export async function GET() {
  try {
    const admin = await getAdminFromCookies();

    if (!admin) {
      // Not authenticated - return null user (not an error)
      return NextResponse.json({ user: null });
    }

    // Return user info (sub = id from JWT payload)
    return NextResponse.json({
      user: {
        id: admin.sub,
        email: admin.email,
      },
    });
  } catch (error) {
    console.error("[Admin Me] Error:", error);
    // On error, treat as not authenticated
    return NextResponse.json({ user: null });
  }
}
