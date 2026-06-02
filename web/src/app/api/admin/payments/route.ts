/**
 * Admin Payments API Proxy
 *
 * GET /api/admin/payments?status=all&search=&page=1&limit=20
 *
 * Verifies admin cookies and proxies to Python backend.
 */

import { NextRequest, NextResponse } from "next/server";
import { getAdminFromCookies, getAdminTokenFromCookies } from "@/lib/admin-auth";

const API_BASE = process.env.API_URL || "http://localhost:8000";

export async function GET(request: NextRequest) {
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

  // Get query params
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status") || "all";
  const search = searchParams.get("search") || "";
  const page = searchParams.get("page") || "1";
  const limit = searchParams.get("limit") || "20";

  try {
    // Build URL with query params
    const url = new URL(`${API_BASE}/admin/payments`);
    url.searchParams.set("status", status);
    // Note: Backend doesn't support search yet, but we pass it for future use
    if (search) {
      url.searchParams.set("search", search);
    }
    url.searchParams.set("page", page);
    url.searchParams.set("limit", limit);

    // Proxy to Python backend with JWT in Authorization header
    const response = await fetch(url.toString(), {
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      const text = await response.text();
      console.error("[Admin Payments Proxy] Backend error:", text);
      return NextResponse.json(
        { error: `Backend error: ${response.status}` },
        { status: response.status }
      );
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error("[Admin Payments Proxy] Error:", error);
    return NextResponse.json(
      { error: "Error al conectar con el backend" },
      { status: 502 }
    );
  }
}
