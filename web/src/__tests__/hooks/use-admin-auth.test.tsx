/**
 * Tests for useAdminAuth hook
 *
 * Tests:
 * - starts with isLoading: true
 * - sets user and isAuthenticated: true when API returns user
 * - sets user: null and isAuthenticated: false when API returns null
 * - logout() calls logout API and redirects
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor, act } from "@testing-library/react";
import { server } from "@/test/mocks/server";
import { http, HttpResponse } from "msw";

// The setup.ts already mocks useRouter, but we need to access the mock
const mockPush = vi.fn();
vi.mock("next/navigation", async () => {
  return {
    useRouter: () => ({
      push: mockPush,
      replace: vi.fn(),
      back: vi.fn(),
      forward: vi.fn(),
      refresh: vi.fn(),
      prefetch: vi.fn(),
    }),
    usePathname: () => "/admin",
    useSearchParams: () => new URLSearchParams(),
  };
});

import { useAdminAuth } from "@/hooks/use-admin-auth";

describe("useAdminAuth", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("starts with isLoading: true", () => {
    // Setup handler to delay response
    server.use(
      http.get("/api/admin/auth/me", async () => {
        await new Promise((resolve) => setTimeout(resolve, 100));
        return HttpResponse.json({ user: null });
      })
    );

    const { result } = renderHook(() => useAdminAuth());

    expect(result.current.isLoading).toBe(true);
    expect(result.current.user).toBe(null);
    expect(result.current.isAuthenticated).toBe(false);
  });

  it("sets user and isAuthenticated: true when API returns user", async () => {
    server.use(
      http.get("/api/admin/auth/me", () => {
        return HttpResponse.json({
          user: { id: "admin-123", email: "admin@test.com" },
        });
      })
    );

    const { result } = renderHook(() => useAdminAuth());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.user).toEqual({
      id: "admin-123",
      email: "admin@test.com",
    });
    expect(result.current.isAuthenticated).toBe(true);
    expect(result.current.error).toBeNull();
  });

  it("sets user: null and isAuthenticated: false when API returns null", async () => {
    server.use(
      http.get("/api/admin/auth/me", () => {
        return HttpResponse.json({ user: null });
      })
    );

    const { result } = renderHook(() => useAdminAuth());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("sets error state when API fails", async () => {
    server.use(
      http.get("/api/admin/auth/me", () => {
        return HttpResponse.json({ error: "Server error" }, { status: 500 });
      })
    );

    const { result } = renderHook(() => useAdminAuth());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
    expect(result.current.error).toBe("Failed to fetch auth state");
  });

  it("logout() calls logout API and redirects to login", async () => {
    // Initial auth state: logged in
    server.use(
      http.get("/api/admin/auth/me", () => {
        return HttpResponse.json({
          user: { id: "admin-123", email: "admin@test.com" },
        });
      }),
      http.post("/api/admin/auth/logout", () => {
        return HttpResponse.json({ success: true });
      })
    );

    const { result } = renderHook(() => useAdminAuth());

    // Wait for initial auth check
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.isAuthenticated).toBe(true);

    // Call logout
    await act(async () => {
      await result.current.logout();
    });

    // Should redirect to login
    expect(mockPush).toHaveBeenCalledWith("/admin/login");

    // State should be cleared
    expect(result.current.user).toBeNull();
    expect(result.current.isAuthenticated).toBe(false);
  });

  it("logout() redirects even if API call fails", async () => {
    server.use(
      http.get("/api/admin/auth/me", () => {
        return HttpResponse.json({
          user: { id: "admin-123", email: "admin@test.com" },
        });
      }),
      http.post("/api/admin/auth/logout", () => {
        return HttpResponse.error();
      })
    );

    const { result } = renderHook(() => useAdminAuth());

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    await act(async () => {
      await result.current.logout();
    });

    // Should still redirect even on error
    expect(mockPush).toHaveBeenCalledWith("/admin/login");
    expect(result.current.user).toBeNull();
  });

  it("refetch() re-fetches auth state", async () => {
    let callCount = 0;

    server.use(
      http.get("/api/admin/auth/me", () => {
        callCount++;
        if (callCount === 1) {
          return HttpResponse.json({ user: null });
        }
        return HttpResponse.json({
          user: { id: "admin-123", email: "admin@test.com" },
        });
      })
    );

    const { result } = renderHook(() => useAdminAuth());

    // Initial state: not authenticated
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.isAuthenticated).toBe(false);

    // Refetch
    await act(async () => {
      await result.current.refetch();
    });

    // Now authenticated
    await waitFor(() => {
      expect(result.current.isAuthenticated).toBe(true);
    });

    expect(result.current.user?.email).toBe("admin@test.com");
  });
});
