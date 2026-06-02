/**
 * Admin Logs Volume API Proxy
 *
 * GET /api/admin/logs/volume?hours=6
 *
 * Verifies admin cookies and proxies to Python backend.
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
    return NextResponse.json(
      { error: "No autenticado" },
      { status: 401 }
    );
  }

  const { searchParams } = new URL(request.url);
  const hours = searchParams.get("hours") || "6";

  try {
    const response = await fetch(`${API_BASE}/admin/logs/volume?hours=${hours}`, {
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

    // Transform backend { hourly: [{ hour, count_2xx, count_4xx, count_5xx }] }
    // to frontend [{ hour, s2xx, s4xx, s5xx }]
    const raw = await response.json() as {
      hourly: Array<{
        hour: string
        count_2xx: number
        count_4xx: number
        count_5xx: number
      }>
    };
    
    const data = (raw.hourly ?? []).map(item => ({
      hour: item.hour,
      s2xx: item.count_2xx,
      s4xx: item.count_4xx,
      s5xx: item.count_5xx,
    }));
    
    return NextResponse.json(data);
  } catch (error) {
    console.error("[Admin Logs Volume Proxy] Error:", error);
    return NextResponse.json(
      { error: "Error al conectar con el backend" },
      { status: 502 }
    );
  }
}
