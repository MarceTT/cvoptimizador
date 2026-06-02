"use client";

/**
 * Admin Authentication Hook
 *
 * Client-side hook for admin authentication using JWT cookies.
 * Fetches auth state from /api/admin/auth/me endpoint.
 *
 * Usage:
 * const { user, isLoading, isAuthenticated, logout } = useAdminAuth();
 */

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";

export interface AdminUser {
  id: string;
  email: string;
}

interface AdminAuthState {
  user: AdminUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  error: string | null;
}

interface UseAdminAuthReturn extends AdminAuthState {
  logout: () => Promise<void>;
  refetch: () => Promise<void>;
}

/**
 * Hook for admin authentication state
 *
 * @returns Auth state and actions (user, isLoading, isAuthenticated, logout, refetch)
 */
export function useAdminAuth(): UseAdminAuthReturn {
  const router = useRouter();
  const [state, setState] = useState<AdminAuthState>({
    user: null,
    isLoading: true,
    isAuthenticated: false,
    error: null,
  });

  const fetchAuthState = useCallback(async () => {
    try {
      setState((prev) => ({ ...prev, isLoading: true, error: null }));

      const response = await fetch("/api/admin/auth/me", {
        credentials: "include", // Include cookies
      });

      if (!response.ok) {
        throw new Error("Failed to fetch auth state");
      }

      const data = await response.json();

      setState({
        user: data.user,
        isLoading: false,
        isAuthenticated: !!data.user,
        error: null,
      });
    } catch (err) {
      console.error("[useAdminAuth] Error:", err);
      setState({
        user: null,
        isLoading: false,
        isAuthenticated: false,
        error: err instanceof Error ? err.message : "Unknown error",
      });
    }
  }, []);

  const logout = useCallback(async () => {
    try {
      await fetch("/api/admin/auth/logout", {
        method: "POST",
        credentials: "include",
      });
    } catch (err) {
      console.error("[useAdminAuth] Logout error:", err);
    } finally {
      // Always redirect to login, even if logout API fails
      // (cookies are cleared server-side anyway)
      setState({
        user: null,
        isLoading: false,
        isAuthenticated: false,
        error: null,
      });
      router.push("/admin/login");
    }
  }, [router]);

  // Fetch auth state on mount
  useEffect(() => {
    fetchAuthState();
  }, [fetchAuthState]);

  return {
    ...state,
    logout,
    refetch: fetchAuthState,
  };
}
