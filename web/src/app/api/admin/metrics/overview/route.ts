/**
 * Admin Overview Metrics API Proxy
 *
 * GET /api/admin/metrics/overview
 *
 * Verifies admin cookies and proxies to Python backend.
 */

import { NextResponse } from "next/server";
import { getAdminFromCookies, getAdminTokenFromCookies } from "@/lib/admin-auth";

const API_BASE = process.env.API_URL || "http://localhost:8000";

export async function GET() {
  // Verify admin auth via cookies
  const [admin, token] = await Promise.all([
    getAdminFromCookies(),
    getAdminTokenFromCookies(),
  ]);

  if (!admin || !token) {
    return NextResponse.json(
      { error: "No autenticado" },
      { status: 401 }
    );
  }

  try {
    // Proxy to Python backend with JWT in Authorization header
    const response = await fetch(`${API_BASE}/admin/metrics/overview`, {
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      return NextResponse.json(
        { error: `Backend error: ${response.status}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error("[Admin Overview Proxy] Error:", error);
    return NextResponse.json(
      { error: "Error al conectar con el backend" },
      { status: 502 }
    );
  }
}
