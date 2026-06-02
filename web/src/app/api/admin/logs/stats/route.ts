/**
 * Admin Logs Stats API Proxy
 *
 * GET /api/admin/logs/stats
 *
 * Verifies admin cookies and proxies to Python backend.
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
    return NextResponse.json(
      { error: "No autenticado" },
      { status: 401 }
    );
  }

  try {
    const response = await fetch(`${API_BASE}/admin/logs/stats`, {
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

    // Transform backend format to frontend format
    const raw = await response.json() as {
      total_24h: number
      errors_24h: number
      errors_delta: number
      warnings_24h: number
      uptime_30d: number
    };
    
    // Calculate downtime minutes from uptime percentage (30 days = 43200 minutes)
    const totalMinutes30d = 30 * 24 * 60;
    const downtimeMinutes = Math.round(totalMinutes30d * (1 - raw.uptime_30d / 100));
    
    return NextResponse.json({
      total_24h: raw.total_24h ?? 0,
      errors_24h: raw.errors_24h ?? 0,
      errors_delta_percent: raw.errors_delta ?? 0,
      warnings_24h: raw.warnings_24h ?? 0,
      uptime_30d: raw.uptime_30d ?? 100,
      downtime_minutes: downtimeMinutes,
    });
  } catch (error) {
    console.error("[Admin Logs Stats Proxy] Error:", error);
    return NextResponse.json(
      { error: "Error al conectar con el backend" },
      { status: 502 }
    );
  }
}
