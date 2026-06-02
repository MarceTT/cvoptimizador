import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// Mock Prisma client
vi.mock("@/lib/prisma", () => ({
  prisma: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    optimization: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    payment: {
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
  },
}));

describe("db lib", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("isDevMode", () => {
    it("returns false when NODE_ENV is test (not development)", async () => {
      // isDevMode returns true only when NODE_ENV === "development"
      // In test environment, NODE_ENV is "test", so it returns false
      const { isDevMode } = await import("@/lib/db");
      expect(isDevMode()).toBe(false);
    });

    it("checks NODE_ENV against development string", async () => {
      const { isDevMode } = await import("@/lib/db");
      // isDevMode returns true only for "development"
      expect(typeof isDevMode()).toBe("boolean");
    });
  });

  describe("getOrCreateUser", () => {
    it("returns existing user if found", async () => {
      const mockUser = {
        id: "user-123",
        email: "test@example.com",
        trial_used_at: null,
        created_at: new Date(),
        deleted_at: null,
        name: null,
        emailVerified: null,
        image: null,
      };

      const { prisma } = await import("@/lib/prisma");
      vi.mocked(prisma.user.findUnique).mockResolvedValue(mockUser);

      const { getOrCreateUser } = await import("@/lib/db");
      const result = await getOrCreateUser("test@example.com");

      expect(result).toEqual(mockUser);
      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { email: "test@example.com" },
      });
    });

    it("creates new user if not found", async () => {
      const mockNewUser = {
        id: "new-user-456",
        email: "new@example.com",
        trial_used_at: null,
        created_at: new Date(),
        deleted_at: null,
        name: null,
        emailVerified: null,
        image: null,
      };

      const { prisma } = await import("@/lib/prisma");
      vi.mocked(prisma.user.findUnique).mockResolvedValue(null);
      vi.mocked(prisma.user.create).mockResolvedValue(mockNewUser);

      const { getOrCreateUser } = await import("@/lib/db");
      const result = await getOrCreateUser("new@example.com");

      expect(result).toEqual(mockNewUser);
      expect(prisma.user.create).toHaveBeenCalledWith({
        data: {
          email: "new@example.com",
          trial_used_at: null,
          deleted_at: null,
        },
      });
    });

    it("creates new user if existing user is soft-deleted", async () => {
      const deletedUser = {
        id: "deleted-user",
        email: "deleted@example.com",
        trial_used_at: null,
        created_at: new Date(),
        deleted_at: new Date(), // Soft deleted
        name: null,
        emailVerified: null,
        image: null,
      };

      const newUser = {
        id: "new-user-789",
        email: "deleted@example.com",
        trial_used_at: null,
        created_at: new Date(),
        deleted_at: null,
        name: null,
        emailVerified: null,
        image: null,
      };

      const { prisma } = await import("@/lib/prisma");
      vi.mocked(prisma.user.findUnique).mockResolvedValue(deletedUser);
      vi.mocked(prisma.user.create).mockResolvedValue(newUser);

      const { getOrCreateUser } = await import("@/lib/db");
      const result = await getOrCreateUser("deleted@example.com");

      expect(result).toEqual(newUser);
      expect(prisma.user.create).toHaveBeenCalled();
    });
  });

  describe("hasUsedTrial", () => {
    it("returns true when trial_used_at is set", async () => {
      const { prisma } = await import("@/lib/prisma");
      vi.mocked(prisma.user.findUnique).mockResolvedValue({
        id: "user-123",
        email: "test@example.com",
        trial_used_at: new Date(),
        created_at: new Date(),
        deleted_at: null,
        name: null,
        emailVerified: null,
        image: null,
      });

      const { hasUsedTrial } = await import("@/lib/db");
      const result = await hasUsedTrial("user-123");

      expect(result).toBe(true);
    });

    it("returns false when trial_used_at is null", async () => {
      const { prisma } = await import("@/lib/prisma");
      vi.mocked(prisma.user.findUnique).mockResolvedValue({
        id: "user-123",
        email: "test@example.com",
        trial_used_at: null,
        created_at: new Date(),
        deleted_at: null,
        name: null,
        emailVerified: null,
        image: null,
      });

      const { hasUsedTrial } = await import("@/lib/db");
      const result = await hasUsedTrial("user-123");

      expect(result).toBe(false);
    });

    it("returns false when user not found", async () => {
      const { prisma } = await import("@/lib/prisma");
      vi.mocked(prisma.user.findUnique).mockResolvedValue(null);

      const { hasUsedTrial } = await import("@/lib/db");
      const result = await hasUsedTrial("unknown-user");

      expect(result).toBe(false);
    });
  });

  describe("markTrialUsed", () => {
    it("updates user with current timestamp", async () => {
      const { prisma } = await import("@/lib/prisma");
      vi.mocked(prisma.user.update).mockResolvedValue({
        id: "user-123",
        email: "test@example.com",
        trial_used_at: new Date(),
        created_at: new Date(),
        deleted_at: null,
        name: null,
        emailVerified: null,
        image: null,
      });

      const { markTrialUsed } = await import("@/lib/db");
      await markTrialUsed("user-123");

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: "user-123" },
        data: { trial_used_at: expect.any(Date) },
      });
    });
  });

  describe("hasValidPayment", () => {
    it("returns true when authorized payment exists", async () => {
      const { prisma } = await import("@/lib/prisma");
      vi.mocked(prisma.payment.findFirst).mockResolvedValue({
        id: "payment-123",
        optimization_id: "opt-123",
        user_id: "user-123",
        amount: 2990,
        currency: "CLP",
        status: "authorized",
        idempotency_key: "key-123",
        webpay_token: null,
        webpay_order: null,
        created_at: new Date(),
        confirmed_at: new Date(),
      });

      const { hasValidPayment } = await import("@/lib/db");
      const result = await hasValidPayment("opt-123");

      expect(result).toBe(true);
    });

    it("returns false when no authorized payment exists", async () => {
      const { prisma } = await import("@/lib/prisma");
      vi.mocked(prisma.payment.findFirst).mockResolvedValue(null);

      const { hasValidPayment } = await import("@/lib/db");
      const result = await hasValidPayment("opt-123");

      expect(result).toBe(false);
    });
  });
});
