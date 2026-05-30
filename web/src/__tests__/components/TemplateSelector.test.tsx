import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { TemplateSelector, TEMPLATES, type TemplateName } from "@/app/(app)/payment/components/template-selector";

describe("TemplateSelector", () => {
  describe("Rendering", () => {
    it("renders all 3 template cards with names and descriptions", () => {
      const onSelect = vi.fn();
      render(<TemplateSelector selected="clasico" onSelect={onSelect} />);

      // Verify all template names are rendered
      expect(screen.getByText("Clásico")).toBeInTheDocument();
      expect(screen.getByText("Moderno")).toBeInTheDocument();
      expect(screen.getByText("Ejecutivo")).toBeInTheDocument();

      // Verify descriptions are rendered (using unique parts)
      expect(screen.getByText(/ATS-friendly/i)).toBeInTheDocument();
      expect(screen.getByText(/sidebar/i)).toBeInTheDocument();
      expect(screen.getByText(/Header prominente/i)).toBeInTheDocument();
    });

    it("renders section header", () => {
      const onSelect = vi.fn();
      render(<TemplateSelector selected="clasico" onSelect={onSelect} />);

      expect(screen.getByText(/elige tu plantilla/i)).toBeInTheDocument();
    });
  });

  describe("Selection state", () => {
    it("highlights the selected template (clasico)", () => {
      const onSelect = vi.fn();
      render(<TemplateSelector selected="clasico" onSelect={onSelect} />);

      const clasicoCard = screen.getByText("Clásico").closest("[data-testid='template-card']");
      expect(clasicoCard).toHaveAttribute("data-selected", "true");
    });

    it("highlights the selected template (moderno)", () => {
      const onSelect = vi.fn();
      render(<TemplateSelector selected="moderno" onSelect={onSelect} />);

      const modernoCard = screen.getByText("Moderno").closest("[data-testid='template-card']");
      expect(modernoCard).toHaveAttribute("data-selected", "true");

      const clasicoCard = screen.getByText("Clásico").closest("[data-testid='template-card']");
      expect(clasicoCard).toHaveAttribute("data-selected", "false");
    });

    it("highlights the selected template (ejecutivo)", () => {
      const onSelect = vi.fn();
      render(<TemplateSelector selected="ejecutivo" onSelect={onSelect} />);

      const ejecutivoCard = screen.getByText("Ejecutivo").closest("[data-testid='template-card']");
      expect(ejecutivoCard).toHaveAttribute("data-selected", "true");
    });
  });

  describe("Interaction", () => {
    it("calls onSelect with template name when clicking a card", async () => {
      const user = userEvent.setup();
      const onSelect = vi.fn();
      render(<TemplateSelector selected="clasico" onSelect={onSelect} />);

      const modernoCard = screen.getByText("Moderno").closest("[data-testid='template-card']");
      await user.click(modernoCard!);

      expect(onSelect).toHaveBeenCalledWith("moderno");
    });

    it("calls onSelect with ejecutivo when clicking ejecutivo card", async () => {
      const user = userEvent.setup();
      const onSelect = vi.fn();
      render(<TemplateSelector selected="clasico" onSelect={onSelect} />);

      const ejecutivoCard = screen.getByText("Ejecutivo").closest("[data-testid='template-card']");
      await user.click(ejecutivoCard!);

      expect(onSelect).toHaveBeenCalledWith("ejecutivo");
    });
  });

  describe("TEMPLATES constant", () => {
    it("exports 3 templates with correct structure", () => {
      expect(TEMPLATES).toHaveLength(3);
      
      for (const template of TEMPLATES) {
        expect(template).toHaveProperty("id");
        expect(template).toHaveProperty("name");
        expect(template).toHaveProperty("description");
      }
    });

    it("has clasico as first template with correct id", () => {
      expect(TEMPLATES[0].id).toBe("clasico");
      expect(TEMPLATES[0].name).toBe("Clásico");
    });

    it("has moderno and ejecutivo with correct ids", () => {
      expect(TEMPLATES[1].id).toBe("moderno");
      expect(TEMPLATES[2].id).toBe("ejecutivo");
    });
  });
});
