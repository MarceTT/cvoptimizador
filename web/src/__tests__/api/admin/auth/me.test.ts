/**
 * Tests for /api/admin/auth/me endpoint
 *
 * Tests:
 * - returns { user: null } when no cookie
 * - returns { user: { id, email } } when valid token
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock getAdminFromCookies before importing the route
const mockGetAdminFromCookies = vi.fn();

vi.mock("@/lib/admin-auth", () => ({
  getAdminFromCookies: () => mockGetAdminFromCookies(),
}));

// Import after mocks
import { GET } from "@/app/api/admin/auth/me/route";

describe("/api/admin/auth/me", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns { user: null } when no cookie present", async () => {
    mockGetAdminFromCookies.mockResolvedValueOnce(null);

    const response = await GET();
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual({ user: null });
  });

  it("returns user info when valid token exists", async () => {
    mockGetAdminFromCookies.mockResolvedValueOnce({
      sub: "admin-123",
      email: "admin@example.com",
      type: "access",
    });

    const response = await GET();
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual({
      user: {
        id: "admin-123",
        email: "admin@example.com",
      },
    });
  });

  it("returns { user: null } on auth error (graceful fallback)", async () => {
    mockGetAdminFromCookies.mockRejectedValueOnce(new Error("Token expired"));

    const response = await GET();
    const data = await response.json();

    expect(response.status).toBe(200);
    expect(data).toEqual({ user: null });
  });
});
