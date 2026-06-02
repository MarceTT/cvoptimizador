/**
 * Tests for /api/auth/register endpoint
 */
import { describe, it, expect, vi, beforeEach } from "vitest";

// Mock prisma
const mockFindUnique = vi.fn();
const mockCreate = vi.fn();

vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: (...args: unknown[]) => mockFindUnique(...args),
      create: (...args: unknown[]) => mockCreate(...args),
    },
  },
}));

// Mock hashPassword
vi.mock("@/lib/auth", () => ({
  hashPassword: vi.fn().mockResolvedValue("hashed-password-123"),
}));

// Import after mocks
import { POST } from "@/app/api/auth/register/route";
import { NextRequest } from "next/server";

function createRequest(body: Record<string, unknown>): NextRequest {
  return new NextRequest("http://localhost:3000/api/auth/register", {
    method: "POST",
    body: JSON.stringify(body),
    headers: { "Content-Type": "application/json" },
  });
}

describe("/api/auth/register", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("validation", () => {
    it("should reject invalid email", async () => {
      const req = createRequest({
        email: "not-an-email",
        password: "12345678",
      });

      const res = await POST(req);
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data.error).toContain("inválido");
    });

    it("should reject short password", async () => {
      const req = createRequest({
        email: "test@example.com",
        password: "1234567", // 7 chars
      });

      const res = await POST(req);
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data.error).toContain("8 caracteres");
    });

    it("should reject missing email", async () => {
      const req = createRequest({
        password: "12345678",
      });

      const res = await POST(req);
      expect(res.status).toBe(400);
    });

    it("should reject missing password", async () => {
      const req = createRequest({
        email: "test@example.com",
      });

      const res = await POST(req);
      expect(res.status).toBe(400);
    });
  });

  describe("existing user", () => {
    it("should reject if email already registered with password", async () => {
      mockFindUnique.mockResolvedValueOnce({
        id: "existing-user",
        email: "test@example.com",
        password: "hashed-existing-password",
      });

      const req = createRequest({
        email: "test@example.com",
        password: "12345678",
      });

      const res = await POST(req);
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data.error).toContain("ya está registrado");
      expect(data.error).toContain("iniciar sesión");
    });

    it("should suggest Google login if user registered with OAuth", async () => {
      mockFindUnique.mockResolvedValueOnce({
        id: "oauth-user",
        email: "test@example.com",
        password: null, // OAuth user has no password
      });

      const req = createRequest({
        email: "test@example.com",
        password: "12345678",
      });

      const res = await POST(req);
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data.error).toContain("Google");
    });
  });

  describe("successful registration", () => {
    it("should create user with hashed password", async () => {
      mockFindUnique.mockResolvedValueOnce(null);
      mockCreate.mockResolvedValueOnce({
        id: "new-user-123",
        email: "test@example.com",
        name: null,
      });

      const req = createRequest({
        email: "test@example.com",
        password: "securepassword123",
      });

      const res = await POST(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.user.email).toBe("test@example.com");
      expect(data.user.id).toBe("new-user-123");

      // Verify password was hashed
      expect(mockCreate).toHaveBeenCalledWith({
        data: {
          email: "test@example.com",
          password: "hashed-password-123",
          name: null,
        },
      });
    });

    it("should store name if provided", async () => {
      mockFindUnique.mockResolvedValueOnce(null);
      mockCreate.mockResolvedValueOnce({
        id: "new-user-123",
        email: "test@example.com",
        name: "Test User",
      });

      const req = createRequest({
        email: "test@example.com",
        password: "securepassword123",
        name: "Test User",
      });

      const res = await POST(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.user.name).toBe("Test User");

      expect(mockCreate).toHaveBeenCalledWith({
        data: {
          email: "test@example.com",
          password: "hashed-password-123",
          name: "Test User",
        },
      });
    });
  });

  describe("error handling", () => {
    it("should return 500 on database error", async () => {
      mockFindUnique.mockRejectedValueOnce(new Error("DB connection failed"));

      const req = createRequest({
        email: "test@example.com",
        password: "12345678",
      });

      const res = await POST(req);
      const data = await res.json();

      expect(res.status).toBe(500);
      expect(data.error).toContain("Error");
    });
  });
});
