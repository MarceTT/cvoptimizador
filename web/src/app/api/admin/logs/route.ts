/**
 * Admin Logs API Proxy
 *
 * GET /api/admin/logs?level=all&source=all&search=&page=1&limit=50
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
  const level = searchParams.get("level") || "all";
  const source = searchParams.get("source") || "";
  const search = searchParams.get("search") || "";
  const page = searchParams.get("page") || "1";
  const limit = searchParams.get("limit") || "50";

  try {
    const params = new URLSearchParams({ level, page, limit });
    if (source) params.set("source", source);
    if (search) params.set("search", search);

    const response = await fetch(`${API_BASE}/admin/logs?${params}`, {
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

    // Transform backend format { logs, total, page, pages } 
    // to frontend format { data, meta: { total, total_pages } }
    const raw = await response.json() as { 
      logs: unknown[]; 
      total: number; 
      page: number; 
      pages: number 
    };
    return NextResponse.json({
      data: raw.logs ?? [],
      meta: {
        total: raw.total ?? 0,
        total_pages: raw.pages ?? 1,
        page: raw.page ?? 1,
      }
    });
  } catch (error) {
    console.error("[Admin Logs Proxy] Error:", error);
    return NextResponse.json(
      { error: "Error al conectar con el backend" },
      { status: 502 }
    );
  }
}
