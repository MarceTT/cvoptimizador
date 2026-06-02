import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { KeywordList, KeywordComparison } from "@/components/KeywordList";

describe("KeywordList", () => {
  describe("Basic rendering", () => {
    it("renders list of keywords as badges", () => {
      render(
        <KeywordList
          title="Test Keywords"
          keywords={["React", "TypeScript", "Node.js"]}
          variant="added"
        />
      );

      expect(screen.getByText("React")).toBeInTheDocument();
      expect(screen.getByText("TypeScript")).toBeInTheDocument();
      expect(screen.getByText("Node.js")).toBeInTheDocument();
    });

    it("renders title correctly", () => {
      render(
        <KeywordList
          title="Keywords agregadas"
          keywords={["React"]}
          variant="added"
        />
      );

      expect(screen.getByText("Keywords agregadas")).toBeInTheDocument();
    });

    it("shows keyword count badge", () => {
      render(
        <KeywordList
          title="Keywords"
          keywords={["React", "TypeScript", "Vue"]}
          variant="added"
        />
      );

      expect(screen.getByText("3")).toBeInTheDocument();
    });
  });

  describe("Empty state", () => {
    it("returns null when keywords array is empty", () => {
      const { container } = render(
        <KeywordList
          title="Empty Keywords"
          keywords={[]}
          variant="added"
        />
      );

      expect(container.firstChild).toBeNull();
    });
  });

  describe("Variant styling", () => {
    it("added variant uses accent styling", () => {
      render(
        <KeywordList
          title="Added"
          keywords={["React"]}
          variant="added"
        />
      );

      // Check for Plus icon (has accent color class)
      const iconContainer = screen.getByText("Added").parentElement;
      const icon = iconContainer?.querySelector("svg");
      expect(icon).toHaveClass("text-accent");
    });

    it("existing variant uses muted styling", () => {
      render(
        <KeywordList
          title="Existing"
          keywords={["React"]}
          variant="existing"
        />
      );

      // Check for CheckCircle2 icon (has muted color class)
      const iconContainer = screen.getByText("Existing").parentElement;
      const icon = iconContainer?.querySelector("svg");
      expect(icon).toHaveClass("text-muted");
    });

    it("missing variant uses danger styling", () => {
      render(
        <KeywordList
          title="Missing"
          keywords={["React"]}
          variant="missing"
        />
      );

      // Check for XCircle icon (has danger color class)
      const iconContainer = screen.getByText("Missing").parentElement;
      const icon = iconContainer?.querySelector("svg");
      expect(icon).toHaveClass("text-danger");
    });
  });

  describe("Custom className", () => {
    it("applies custom className", () => {
      const { container } = render(
        <KeywordList
          title="Keywords"
          keywords={["React"]}
          variant="added"
          className="custom-class"
        />
      );

      expect(container.firstChild).toHaveClass("custom-class");
    });
  });
});

describe("KeywordComparison", () => {
  describe("Basic rendering", () => {
    it("renders all three keyword sections", () => {
      render(
        <KeywordComparison
          keywordsAdded={["React"]}
          keywordsExisting={["TypeScript"]}
          keywordsMissing={["AWS"]}
        />
      );

      expect(screen.getByText("Keywords agregadas")).toBeInTheDocument();
      expect(screen.getByText("Keywords que ya tenías")).toBeInTheDocument();
      expect(screen.getByText("Keywords que faltan")).toBeInTheDocument();
    });

    it("shows all keywords from each category", () => {
      render(
        <KeywordComparison
          keywordsAdded={["React", "Vue"]}
          keywordsExisting={["TypeScript", "JavaScript"]}
          keywordsMissing={["AWS", "Docker"]}
        />
      );

      expect(screen.getByText("React")).toBeInTheDocument();
      expect(screen.getByText("Vue")).toBeInTheDocument();
      expect(screen.getByText("TypeScript")).toBeInTheDocument();
      expect(screen.getByText("JavaScript")).toBeInTheDocument();
      expect(screen.getByText("AWS")).toBeInTheDocument();
      expect(screen.getByText("Docker")).toBeInTheDocument();
    });
  });

  describe("Optional missing keywords", () => {
    it("does not render missing section when keywordsMissing is empty", () => {
      render(
        <KeywordComparison
          keywordsAdded={["React"]}
          keywordsExisting={["TypeScript"]}
          keywordsMissing={[]}
        />
      );

      expect(screen.queryByText("Keywords que faltan")).not.toBeInTheDocument();
    });

    it("does not render missing section when keywordsMissing is not provided", () => {
      render(
        <KeywordComparison
          keywordsAdded={["React"]}
          keywordsExisting={["TypeScript"]}
        />
      );

      expect(screen.queryByText("Keywords que faltan")).not.toBeInTheDocument();
    });
  });

  describe("Empty sections", () => {
    it("does not render added section when keywordsAdded is empty", () => {
      render(
        <KeywordComparison
          keywordsAdded={[]}
          keywordsExisting={["TypeScript"]}
        />
      );

      expect(screen.queryByText("Keywords agregadas")).not.toBeInTheDocument();
    });

    it("does not render existing section when keywordsExisting is empty", () => {
      render(
        <KeywordComparison
          keywordsAdded={["React"]}
          keywordsExisting={[]}
        />
      );

      expect(screen.queryByText("Keywords que ya tenías")).not.toBeInTheDocument();
    });

    it("handles all empty arrays", () => {
      const { container } = render(
        <KeywordComparison
          keywordsAdded={[]}
          keywordsExisting={[]}
          keywordsMissing={[]}
        />
      );

      // Only the outer div should be rendered, with no children
      expect(container.firstChild?.childNodes).toHaveLength(0);
    });
  });

  describe("Custom className", () => {
    it("applies custom className", () => {
      const { container } = render(
        <KeywordComparison
          keywordsAdded={["React"]}
          keywordsExisting={["TypeScript"]}
          className="custom-comparison-class"
        />
      );

      expect(container.firstChild).toHaveClass("custom-comparison-class");
    });
  });
});
