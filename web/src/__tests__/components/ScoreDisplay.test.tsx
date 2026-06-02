import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { ScoreDisplay } from "@/components/ScoreDisplay";

describe("ScoreDisplay", () => {
  describe("Score rendering", () => {
    it("renders before and after scores", () => {
      render(<ScoreDisplay scoreBefore={45} scoreAfter={85} />);

      expect(screen.getByText("45")).toBeInTheDocument();
      expect(screen.getByText("85")).toBeInTheDocument();
      expect(screen.getByText("Antes")).toBeInTheDocument();
      expect(screen.getByText("Después")).toBeInTheDocument();
    });

    it("shows correct improvement points", () => {
      render(<ScoreDisplay scoreBefore={40} scoreAfter={80} />);

      expect(screen.getByText("+40 puntos")).toBeInTheDocument();
    });

    it("shows improvement percentage", () => {
      render(<ScoreDisplay scoreBefore={50} scoreAfter={75} />);

      // (75 - 50) / 50 * 100 = 50%
      expect(screen.getByText("+50% de mejora")).toBeInTheDocument();
    });
  });

  describe("Score color coding", () => {
    it("low score (0-49) shows red styling", () => {
      render(<ScoreDisplay scoreBefore={30} scoreAfter={40} />);

      // Check for red class in before score (30)
      const beforeScore = screen.getByText("30");
      expect(beforeScore).toHaveClass("text-red-400");

      // Check for red class in after score (40)
      const afterScore = screen.getByText("40");
      expect(afterScore).toHaveClass("text-red-500");
    });

    it("medium score (50-69) shows yellow styling", () => {
      render(<ScoreDisplay scoreBefore={55} scoreAfter={65} />);

      // Check for yellow class in before score
      const beforeScore = screen.getByText("55");
      expect(beforeScore).toHaveClass("text-yellow-400");

      // Check for yellow class in after score
      const afterScore = screen.getByText("65");
      expect(afterScore).toHaveClass("text-yellow-500");
    });

    it("high score (70-100) shows green styling", () => {
      render(<ScoreDisplay scoreBefore={75} scoreAfter={90} />);

      // Check for green class in before score
      const beforeScore = screen.getByText("75");
      expect(beforeScore).toHaveClass("text-green-400");

      // Check for green class in after score
      const afterScore = screen.getByText("90");
      expect(afterScore).toHaveClass("text-green-500");
    });

    it("shows correct labels for low scores", () => {
      render(<ScoreDisplay scoreBefore={30} scoreAfter={40} />);

      // Both scores are "Bajo" (< 50)
      const bajoLabels = screen.getAllByText("Bajo");
      expect(bajoLabels).toHaveLength(2);
    });

    it("shows correct labels for medium scores", () => {
      render(<ScoreDisplay scoreBefore={55} scoreAfter={65} />);

      // Both scores are "Mejorable" (50-69)
      const mejorableLabels = screen.getAllByText("Mejorable");
      expect(mejorableLabels).toHaveLength(2);
    });

    it("shows correct labels for high scores", () => {
      render(<ScoreDisplay scoreBefore={75} scoreAfter={95} />);

      // Both scores are "Excelente" (>= 70)
      const excelenteLabels = screen.getAllByText("Excelente");
      expect(excelenteLabels).toHaveLength(2);
    });
  });

  describe("Improvement display", () => {
    it("shows trending up icon for positive improvement", () => {
      render(<ScoreDisplay scoreBefore={40} scoreAfter={80} />);

      // Find the improvement badge by its text, then get the direct parent with classes
      const improvementText = screen.getByText("+40 puntos");
      const improvementBadge = improvementText.closest(
        ".bg-green-100"
      ) as HTMLElement;
      expect(improvementBadge).toBeInTheDocument();
      expect(improvementBadge).toHaveClass("text-green-700");
    });

    it("shows trending down icon for negative improvement", () => {
      render(<ScoreDisplay scoreBefore={80} scoreAfter={40} />);

      // Find the improvement badge by its text
      const improvementText = screen.getByText("-40 puntos");
      const improvementBadge = improvementText.closest(
        ".bg-red-100"
      ) as HTMLElement;
      expect(improvementBadge).toBeInTheDocument();
      expect(improvementBadge).toHaveClass("text-red-700");
    });

    it("shows neutral styling for zero improvement", () => {
      render(<ScoreDisplay scoreBefore={50} scoreAfter={50} />);

      // Find the improvement badge by its text
      const improvementText = screen.getByText("0 puntos");
      const improvementBadge = improvementText.closest(
        ".bg-muted"
      ) as HTMLElement;
      expect(improvementBadge).toBeInTheDocument();
      expect(improvementBadge).toHaveClass("text-muted-foreground");
    });

    it("does not show percentage for zero improvement", () => {
      render(<ScoreDisplay scoreBefore={50} scoreAfter={50} />);

      expect(screen.queryByText(/% de mejora/)).not.toBeInTheDocument();
    });
  });

  describe("Edge cases", () => {
    it("handles score of 0 before", () => {
      render(<ScoreDisplay scoreBefore={0} scoreAfter={50} />);

      expect(screen.getByText("0")).toBeInTheDocument();
      expect(screen.getByText("50")).toBeInTheDocument();
      // When before is 0, improvement percent should be 100%
      expect(screen.getByText("+100% de mejora")).toBeInTheDocument();
    });

    it("handles both scores at 0", () => {
      render(<ScoreDisplay scoreBefore={0} scoreAfter={0} />);

      const zeroScores = screen.getAllByText("0");
      expect(zeroScores).toHaveLength(2);
      // No percentage shown when both are 0
      expect(screen.queryByText(/% de mejora/)).not.toBeInTheDocument();
    });

    it("handles max score (100)", () => {
      render(<ScoreDisplay scoreBefore={80} scoreAfter={100} />);

      expect(screen.getByText("100")).toBeInTheDocument();
      expect(screen.getByText("+20 puntos")).toBeInTheDocument();
    });

    it("applies custom className", () => {
      const { container } = render(
        <ScoreDisplay
          scoreBefore={50}
          scoreAfter={75}
          className="custom-class"
        />
      );

      expect(container.firstChild).toHaveClass("custom-class");
    });
  });
});
