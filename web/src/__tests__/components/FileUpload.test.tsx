import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FileUpload } from "@/components/FileUpload";

// Mock DataTransfer for jsdom environment
function createMockDataTransfer(files: File[]) {
  return {
    files,
    items: files.map((file) => ({ kind: "file", type: file.type, getAsFile: () => file })),
    types: ["Files"],
  };
}

describe("FileUpload", () => {
  const defaultProps = {
    onFileSelect: vi.fn(),
    onError: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe("File validation", () => {
    it("calls onFileSelect with valid PDF file", async () => {
      const user = userEvent.setup();
      render(<FileUpload {...defaultProps} />);

      const input = screen.getByLabelText(/Subir archivo PDF o DOCX/i);
      const validPDF = new File(["pdf content"], "resume.pdf", {
        type: "application/pdf",
      });

      await user.upload(input, validPDF);

      expect(defaultProps.onFileSelect).toHaveBeenCalledWith(validPDF);
      expect(defaultProps.onError).not.toHaveBeenCalled();
    });

    it("calls onFileSelect with valid DOCX file", async () => {
      const user = userEvent.setup();
      render(<FileUpload {...defaultProps} />);

      const input = screen.getByLabelText(/Subir archivo PDF o DOCX/i);
      const validDOCX = new File(["docx content"], "resume.docx", {
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      });

      await user.upload(input, validDOCX);

      expect(defaultProps.onFileSelect).toHaveBeenCalledWith(validDOCX);
      expect(defaultProps.onError).not.toHaveBeenCalled();
    });

    it("calls onError for invalid file type (TXT) via direct onChange", () => {
      // userEvent.upload respects accept attribute, so we use fireEvent for invalid files
      render(<FileUpload {...defaultProps} />);

      const input = screen.getByLabelText(
        /Subir archivo PDF o DOCX/i
      ) as HTMLInputElement;
      const invalidFile = new File(["text content"], "resume.txt", {
        type: "text/plain",
      });

      // Create a mock FileList-like object
      Object.defineProperty(input, "files", {
        value: [invalidFile],
        writable: false,
      });

      fireEvent.change(input);

      expect(defaultProps.onError).toHaveBeenCalledWith({
        code: "invalid_type",
        message: "Solo se aceptan archivos PDF o DOCX",
      });
      expect(defaultProps.onFileSelect).not.toHaveBeenCalled();
    });

    it("calls onError when file is too large (>5MB)", () => {
      render(<FileUpload {...defaultProps} />);

      const input = screen.getByLabelText(
        /Subir archivo PDF o DOCX/i
      ) as HTMLInputElement;
      // Create a file larger than 5MB (5 * 1024 * 1024 bytes)
      const largeContent = new Array(5 * 1024 * 1024 + 1).fill("x").join("");
      const largeFile = new File([largeContent], "large.pdf", {
        type: "application/pdf",
      });

      Object.defineProperty(input, "files", {
        value: [largeFile],
        writable: false,
      });

      fireEvent.change(input);

      expect(defaultProps.onError).toHaveBeenCalledWith({
        code: "file_too_large",
        message: "Archivo muy grande (máx 5MB)",
      });
      expect(defaultProps.onFileSelect).not.toHaveBeenCalled();
    });
  });

  describe("Drag and drop", () => {
    function getDropZone() {
      // The drop zone is the outer div with border-dashed class
      return document.querySelector(".border-dashed") as HTMLElement;
    }

    it("handles file drop correctly", () => {
      render(<FileUpload {...defaultProps} />);

      const dropZone = getDropZone();
      const validPDF = new File(["pdf content"], "resume.pdf", {
        type: "application/pdf",
      });

      fireEvent.drop(dropZone, {
        dataTransfer: createMockDataTransfer([validPDF]),
      });

      expect(defaultProps.onFileSelect).toHaveBeenCalledWith(validPDF);
    });

    it("shows drag over visual state", () => {
      render(<FileUpload {...defaultProps} />);

      const dropZone = getDropZone();

      fireEvent.dragOver(dropZone, {
        dataTransfer: createMockDataTransfer([]),
      });

      // Component should show isDragging state - check for primary border
      expect(dropZone).toHaveClass("border-primary");
    });

    it("removes drag state on drag leave", () => {
      render(<FileUpload {...defaultProps} />);

      const dropZone = getDropZone();

      fireEvent.dragOver(dropZone, {
        dataTransfer: createMockDataTransfer([]),
      });
      fireEvent.dragLeave(dropZone);

      // Component should not show isDragging state after drag leave
      expect(dropZone).toHaveClass("border-border");
    });
  });

  describe("Disabled state", () => {
    it("prevents file selection when disabled", () => {
      render(<FileUpload {...defaultProps} disabled />);

      const input = screen.getByLabelText(/Subir archivo PDF o DOCX/i);
      expect(input).toBeDisabled();
    });

    it("prevents drag and drop when disabled", () => {
      render(<FileUpload {...defaultProps} disabled />);

      const dropZone = document.querySelector(".border-dashed") as HTMLElement;
      const validPDF = new File(["pdf content"], "resume.pdf", {
        type: "application/pdf",
      });

      fireEvent.drop(dropZone, {
        dataTransfer: createMockDataTransfer([validPDF]),
      });

      expect(defaultProps.onFileSelect).not.toHaveBeenCalled();
    });
  });

  describe("File selection display", () => {
    it("shows file name after selection", async () => {
      const user = userEvent.setup();
      render(<FileUpload {...defaultProps} />);

      const input = screen.getByLabelText(/Subir archivo PDF o DOCX/i);
      const validPDF = new File(["pdf content"], "my-resume.pdf", {
        type: "application/pdf",
      });

      await user.upload(input, validPDF);

      expect(screen.getByText("my-resume.pdf")).toBeInTheDocument();
    });

    it("shows file size after selection", async () => {
      const user = userEvent.setup();
      render(<FileUpload {...defaultProps} />);

      const input = screen.getByLabelText(/Subir archivo PDF o DOCX/i);
      const content = "a".repeat(1024); // 1KB
      const validPDF = new File([content], "resume.pdf", {
        type: "application/pdf",
      });

      await user.upload(input, validPDF);

      expect(screen.getByText("1.0 KB")).toBeInTheDocument();
    });

    it("allows removing selected file", async () => {
      const user = userEvent.setup();
      render(<FileUpload {...defaultProps} />);

      const input = screen.getByLabelText(/Subir archivo PDF o DOCX/i);
      const validPDF = new File(["pdf content"], "resume.pdf", {
        type: "application/pdf",
      });

      await user.upload(input, validPDF);

      // File should be shown
      expect(screen.getByText("resume.pdf")).toBeInTheDocument();

      // Click remove button
      const removeButton = screen.getByRole("button", {
        name: /Eliminar archivo/i,
      });
      await user.click(removeButton);

      // File should no longer be shown, upload area should return
      expect(screen.queryByText("resume.pdf")).not.toBeInTheDocument();
      expect(screen.getByText(/Hacé clic para subir/i)).toBeInTheDocument();
    });
  });

  describe("Initial state", () => {
    it("renders upload instructions", () => {
      render(<FileUpload {...defaultProps} />);

      expect(screen.getByText(/Hacé clic para subir/i)).toBeInTheDocument();
      expect(screen.getByText(/o arrastrá tu archivo/i)).toBeInTheDocument();
      expect(screen.getByText(/PDF o DOCX \(máx\. 5MB\)/i)).toBeInTheDocument();
    });

    it("has accessible file input", () => {
      render(<FileUpload {...defaultProps} />);

      const input = screen.getByLabelText(/Subir archivo PDF o DOCX/i);
      expect(input).toHaveAttribute("type", "file");
      expect(input).toHaveAttribute(
        "accept",
        ".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      );
    });
  });

  describe("Edge cases", () => {
    it("accepts file by extension even if MIME type is wrong", async () => {
      const user = userEvent.setup();
      render(<FileUpload {...defaultProps} />);

      const input = screen.getByLabelText(/Subir archivo PDF o DOCX/i);
      // File with wrong MIME type but correct extension
      const file = new File(["content"], "resume.pdf", {
        type: "application/octet-stream",
      });

      await user.upload(input, file);

      expect(defaultProps.onFileSelect).toHaveBeenCalledWith(file);
    });
  });
});
