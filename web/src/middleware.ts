/**
 * Next.js Middleware
 *
 * Protects /admin routes by checking for admin_token cookie.
 * Full JWT verification happens in API routes; middleware
 * does a fast check for performance at the Edge.
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Only protect /admin routes
  if (!pathname.startsWith("/admin")) {
    return NextResponse.next();
  }

  // Allow /admin/login without auth
  if (pathname === "/admin/login") {
    return NextResponse.next();
  }

  // Allow admin auth API routes (they handle their own auth)
  if (pathname.startsWith("/api/admin/auth")) {
    return NextResponse.next();
  }

  // Check for admin_token cookie
  const adminToken = request.cookies.get("admin_token")?.value;

  if (!adminToken) {
    // No token - redirect to login
    const loginUrl = new URL("/admin/login", request.url);
    // Preserve the intended destination for redirect after login
    loginUrl.searchParams.set("callbackUrl", pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Note: Full JWT verification happens in API routes and server components
  // Middleware just checks cookie presence for performance at the Edge
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
