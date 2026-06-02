/**
 * Admin Cohort Conversion API Proxy
 * GET /api/admin/cohorts/conversion
 */

import { NextResponse } from "next/server";
import { getAdminFromCookies, getAdminTokenFromCookies } from "@/lib/admin-auth";

const API_BASE = process.env.API_URL || "http://localhost:8000";

export async function GET() {
  const [admin, token] = await Promise.all([
    getAdminFromCookies(),
    getAdminTokenFromCookies(),
  ]);

  if (!admin || !token) {
    return NextResponse.json({ error: "No autenticado" }, { status: 401 });
  }

  try {
    const response = await fetch(`${API_BASE}/admin/cohorts/conversion`, {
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
    console.error("[Cohort Conversion Proxy] Error:", error);
    return NextResponse.json({ error: "Error al conectar con el backend" }, { status: 502 });
  }
}
