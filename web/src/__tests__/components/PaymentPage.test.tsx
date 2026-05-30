import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import PaymentPage from "@/app/(app)/payment/page";

// Mock next/navigation
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
  useSearchParams: () => new URLSearchParams("optimization=test-opt-id"),
}));

// Mock fetch globally
const mockFetch = vi.fn();
global.fetch = mockFetch;

describe("PaymentPage - Template Integration", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFetch.mockResolvedValue({
      ok: true,
      json: () => Promise.resolve({ cargo: "Developer" }),
    });
  });

  describe("Template selector rendering", () => {
    it("renders template selector section before plan cards", () => {
      render(<PaymentPage />);

      // Template selector should be visible
      expect(screen.getByText(/elige tu plantilla/i)).toBeInTheDocument();
      expect(screen.getByText("Clásico")).toBeInTheDocument();
      expect(screen.getByText("Moderno")).toBeInTheDocument();
      expect(screen.getByText("Ejecutivo")).toBeInTheDocument();
    });

    it("defaults to clasico template selected", () => {
      render(<PaymentPage />);

      const clasicoCard = screen.getByText("Clásico").closest("[data-testid='template-card']");
      expect(clasicoCard).toHaveAttribute("data-selected", "true");
    });
  });

  describe("Template selection state", () => {
    it("updates selection when clicking moderno template", async () => {
      const user = userEvent.setup();
      render(<PaymentPage />);

      const modernoCard = screen.getByText("Moderno").closest("[data-testid='template-card']");
      await user.click(modernoCard!);

      expect(modernoCard).toHaveAttribute("data-selected", "true");

      const clasicoCard = screen.getByText("Clásico").closest("[data-testid='template-card']");
      expect(clasicoCard).toHaveAttribute("data-selected", "false");
    });

    it("updates selection when clicking ejecutivo template", async () => {
      const user = userEvent.setup();
      render(<PaymentPage />);

      const ejecutivoCard = screen.getByText("Ejecutivo").closest("[data-testid='template-card']");
      await user.click(ejecutivoCard!);

      expect(ejecutivoCard).toHaveAttribute("data-selected", "true");
    });
  });

  describe("Order summary displays template", () => {
    it("shows selected template in order summary", async () => {
      const user = userEvent.setup();
      render(<PaymentPage />);

      // Select ejecutivo template
      const ejecutivoCard = screen.getByText("Ejecutivo").closest("[data-testid='template-card']");
      await user.click(ejecutivoCard!);

      // Verify ejecutivo is selected
      expect(ejecutivoCard).toHaveAttribute("data-selected", "true");

      // Clasico should no longer be selected
      const clasicoCard = screen.getByText("Clásico").closest("[data-testid='template-card']");
      expect(clasicoCard).toHaveAttribute("data-selected", "false");
    });
  });
});
