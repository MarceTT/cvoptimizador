/**
 * Admin Cohort Revenue Curve API Proxy
 * GET /api/admin/cohorts/revenue-curve?days=90
 */

import { NextRequest, NextResponse } from "next/server";
import { getAdminFromCookies, getAdminTokenFromCookies } from "@/lib/admin-auth";

const API_BASE = process.env.API_URL || "http://localhost:8000";

export async function GET(request: NextRequest) {
  const [admin, token] = await Promise.all([
    getAdminFromCookies(),
    getAdminTokenFromCookies(),
  ]);

  if (!admin || !token) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const days = searchParams.get("days") || "90";

  try {
    const response = await fetch(`${API_BASE}/admin/cohorts/revenue-curve?days=${days}`, {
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

    return NextResponse.json(await response.json());
  } catch (error) {
    console.error("[Cohort Revenue Curve Proxy] Error:", error);
    return NextResponse.json({ error: "Error al conectar con el backend" }, { status: 502 });
  }
}
