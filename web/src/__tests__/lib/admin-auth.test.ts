/**
 * Tests for admin authentication library
 *
 * Tests:
 * - hashRefreshToken: SHA-256 hashing (pure function, no jose)
 * - setAdminCookies / clearAdminCookies: Cookie management
 * - getAdminFromCookies: Cookie retrieval
 *
 * Note: signAccessToken/signRefreshToken/verifyAccessToken/verifyRefreshToken
 * are tested in the backend (api/tests/test_admin_auth.py) because jose
 * has jsdom compatibility issues with Web Crypto API.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { createHash } from "crypto";

// Mock next/headers cookies
const mockCookieStore = {
  get: vi.fn(),
  set: vi.fn(),
  delete: vi.fn(),
};

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => mockCookieStore),
}));

// Import the module after mocks are set up
import {
  hashRefreshToken,
  setAdminCookies,
  clearAdminCookies,
  getAdminFromCookies,
} from "@/lib/admin-auth";

describe("admin-auth", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe("hashRefreshToken", () => {
    it("returns SHA-256 hex hash of the token", () => {
      const token = "test-refresh-token-123";
      const hash = hashRefreshToken(token);

      // Verify it's a valid SHA-256 hex string (64 chars)
      expect(hash).toHaveLength(64);
      expect(/^[a-f0-9]{64}$/.test(hash)).toBe(true);

      // Verify the hash matches crypto's output
      const expectedHash = createHash("sha256").update(token).digest("hex");
      expect(hash).toBe(expectedHash);
    });

    it("produces different hashes for different tokens", () => {
      const hash1 = hashRefreshToken("token-a");
      const hash2 = hashRefreshToken("token-b");

      expect(hash1).not.toBe(hash2);
    });

    it("produces same hash for same token (deterministic)", () => {
      const token = "same-token-123";
      const hash1 = hashRefreshToken(token);
      const hash2 = hashRefreshToken(token);

      expect(hash1).toBe(hash2);
    });
  });

  describe("setAdminCookies", () => {
    it("sets both access and refresh token cookies", async () => {
      await setAdminCookies("access-token-123", "refresh-token-456");

      expect(mockCookieStore.set).toHaveBeenCalledTimes(2);

      // Check access token cookie call
      expect(mockCookieStore.set).toHaveBeenCalledWith(
        "admin_token",
        "access-token-123",
        expect.objectContaining({
          httpOnly: true,
          path: "/admin",
          maxAge: 15 * 60, // 15 minutes
        })
      );

      // Check refresh token cookie call
      expect(mockCookieStore.set).toHaveBeenCalledWith(
        "admin_refresh_token",
        "refresh-token-456",
        expect.objectContaining({
          httpOnly: true,
          path: "/admin",
          maxAge: 7 * 24 * 60 * 60, // 7 days
        })
      );
    });
  });

  describe("clearAdminCookies", () => {
    it("deletes both cookie names with correct path", async () => {
      await clearAdminCookies();

      expect(mockCookieStore.delete).toHaveBeenCalledTimes(2);
      expect(mockCookieStore.delete).toHaveBeenCalledWith({
        name: "admin_token",
        path: "/admin",
      });
      expect(mockCookieStore.delete).toHaveBeenCalledWith({
        name: "admin_refresh_token",
        path: "/admin",
      });
    });
  });

  describe("getAdminFromCookies", () => {
    it("returns null when no access token cookie", async () => {
      mockCookieStore.get.mockReturnValue(undefined);

      const payload = await getAdminFromCookies();

      expect(payload).toBeNull();
    });

    it("returns null when access token is invalid", async () => {
      mockCookieStore.get.mockReturnValue({ value: "invalid-token" });

      const payload = await getAdminFromCookies();

      expect(payload).toBeNull();
    });

    it("returns null when access token cookie value is empty", async () => {
      mockCookieStore.get.mockReturnValue({ value: "" });

      const payload = await getAdminFromCookies();

      expect(payload).toBeNull();
    });
  });
});
