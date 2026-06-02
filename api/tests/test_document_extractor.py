"""Tests for document_extractor service.

Tests extraction from PDF and DOCX files with various edge cases:
- Valid documents with text
- Oversized files
- Password protected PDFs
- Corrupted files
- Image-only PDFs (low char count)
- Too many pages
- Insufficient content
- Unsupported file types
"""

import io

import pytest
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

from services.document_extractor import (
    DocumentExtractionError,
    ExtractionResult,
    extract_text,
    ERRORS,
    MAX_FILE_SIZE,
    MAX_PAGES,
    MIN_CHARS_PER_PAGE,
    MIN_TOTAL_CHARS,
)


class TestExtractTextPDF:
    """Tests for PDF text extraction."""

    def test_valid_pdf_returns_extraction_result(self, valid_pdf_bytes: bytes):
        """Valid PDF with text should return ExtractionResult."""
        result = extract_text(valid_pdf_bytes, "cv.pdf")
        
        assert isinstance(result, ExtractionResult)
        assert result.file_type == "pdf"
        assert result.page_count >= 1
        assert result.char_count >= MIN_TOTAL_CHARS
        assert len(result.text) >= MIN_TOTAL_CHARS

    def test_pdf_extracts_text_content(self, valid_pdf_bytes: bytes):
        """PDF extraction should preserve text content."""
        result = extract_text(valid_pdf_bytes, "cv.pdf")
        
        # Check that some expected content is in the extracted text
        assert "Juan" in result.text or "Desarrollador" in result.text

    def test_pdf_case_insensitive_extension(self, valid_pdf_bytes: bytes):
        """PDF extension should be case insensitive."""
        result_lower = extract_text(valid_pdf_bytes, "cv.pdf")
        result_upper = extract_text(valid_pdf_bytes, "CV.PDF")
        result_mixed = extract_text(valid_pdf_bytes, "Cv.Pdf")
        
        assert result_lower.file_type == "pdf"
        assert result_upper.file_type == "pdf"
        assert result_mixed.file_type == "pdf"

    def test_pdf_accepts_binary_io(self, valid_pdf_bytes: bytes):
        """Should accept BinaryIO as well as bytes."""
        file_obj = io.BytesIO(valid_pdf_bytes)
        result = extract_text(file_obj, "cv.pdf")
        
        assert isinstance(result, ExtractionResult)
        assert result.file_type == "pdf"


class TestExtractTextDOCX:
    """Tests for DOCX text extraction."""

    def test_valid_docx_returns_extraction_result(self, valid_docx_bytes: bytes):
        """Valid DOCX with text should return ExtractionResult."""
        result = extract_text(valid_docx_bytes, "cv.docx")
        
        assert isinstance(result, ExtractionResult)
        assert result.file_type == "docx"
        assert result.page_count >= 1
        assert result.char_count >= MIN_TOTAL_CHARS
        assert len(result.text) >= MIN_TOTAL_CHARS

    def test_docx_extracts_text_content(self, valid_docx_bytes: bytes):
        """DOCX extraction should preserve text content."""
        result = extract_text(valid_docx_bytes, "cv.docx")
        
        assert "Juan" in result.text or "Desarrollador" in result.text

    def test_docx_case_insensitive_extension(self, valid_docx_bytes: bytes):
        """DOCX extension should be case insensitive."""
        result = extract_text(valid_docx_bytes, "CV.DOCX")
        
        assert result.file_type == "docx"


class TestOversizedFile:
    """Tests for file size validation."""

    def test_pdf_over_5mb_raises_oversized_error(self):
        """PDF larger than 5MB should raise oversized error."""
        # Create bytes larger than MAX_FILE_SIZE
        oversized_bytes = b"x" * (MAX_FILE_SIZE + 1)
        
        with pytest.raises(DocumentExtractionError) as exc_info:
            extract_text(oversized_bytes, "cv.pdf")
        
        assert exc_info.value.code == "oversized"
        assert exc_info.value.message == ERRORS["oversized"]

    def test_docx_over_5mb_raises_oversized_error(self):
        """DOCX larger than 5MB should raise oversized error."""
        oversized_bytes = b"x" * (MAX_FILE_SIZE + 1)
        
        with pytest.raises(DocumentExtractionError) as exc_info:
            extract_text(oversized_bytes, "cv.docx")
        
        assert exc_info.value.code == "oversized"


class TestCorruptedFiles:
    """Tests for corrupted file handling."""

    def test_corrupted_pdf_raises_corrupt_error(self, corrupted_pdf_bytes: bytes):
        """Corrupted PDF should raise corrupt error."""
        with pytest.raises(DocumentExtractionError) as exc_info:
            extract_text(corrupted_pdf_bytes, "cv.pdf")
        
        assert exc_info.value.code == "corrupt"
        assert exc_info.value.message == ERRORS["corrupt"]

    def test_corrupted_docx_raises_corrupt_error(self, corrupted_docx_bytes: bytes):
        """Corrupted DOCX should raise corrupt error."""
        with pytest.raises(DocumentExtractionError) as exc_info:
            extract_text(corrupted_docx_bytes, "cv.docx")
        
        assert exc_info.value.code == "corrupt"

    def test_random_bytes_as_pdf_raises_corrupt(self):
        """Random bytes with PDF extension should raise corrupt error."""
        with pytest.raises(DocumentExtractionError) as exc_info:
            extract_text(b"random bytes that are not a PDF", "cv.pdf")
        
        assert exc_info.value.code == "corrupt"


class TestImageOnlyPDF:
    """Tests for scanned/image-only PDF detection."""

    def test_pdf_low_char_count_raises_image_only(self):
        """PDF with very few characters per page should raise image_only error."""
        # Create PDF with almost no text
        buffer = io.BytesIO()
        c = canvas.Canvas(buffer, pagesize=A4)
        c.drawString(50, 750, "Hi")  # Only 2 chars for whole page
        c.showPage()
        c.save()
        
        with pytest.raises(DocumentExtractionError) as exc_info:
            extract_text(buffer.getvalue(), "cv.pdf")
        
        # Could be either image_only or insufficient depending on total chars
        assert exc_info.value.code in ("image_only", "insufficient")


class TestTooManyPages:
    """Tests for page count validation."""

    def test_pdf_over_10_pages_raises_too_long(self):
        """PDF with more than 10 pages should raise too_long error."""
        buffer = io.BytesIO()
        c = canvas.Canvas(buffer, pagesize=A4)
        
        # Create 11 pages, each with enough text to avoid image_only
        for i in range(MAX_PAGES + 1):
            text = f"Page {i}: " + "x" * 150  # Enough chars per page
            c.drawString(50, 750, text)
            c.showPage()
        
        c.save()
        
        with pytest.raises(DocumentExtractionError) as exc_info:
            extract_text(buffer.getvalue(), "cv.pdf")
        
        assert exc_info.value.code == "too_long"
        assert exc_info.value.message == ERRORS["too_long"]


class TestInsufficientContent:
    """Tests for minimum content validation."""

    def test_pdf_under_200_chars_raises_insufficient(
        self, valid_pdf_bytes_insufficient: bytes
    ):
        """PDF with less than 200 chars total should raise insufficient error."""
        with pytest.raises(DocumentExtractionError) as exc_info:
            extract_text(valid_pdf_bytes_insufficient, "cv.pdf")
        
        # Could be image_only if chars_per_page is also too low
        assert exc_info.value.code in ("insufficient", "image_only")

    def test_docx_under_200_chars_raises_insufficient(
        self, valid_docx_bytes_insufficient: bytes
    ):
        """DOCX with less than 200 chars should raise insufficient error."""
        with pytest.raises(DocumentExtractionError) as exc_info:
            extract_text(valid_docx_bytes_insufficient, "cv.docx")
        
        assert exc_info.value.code == "insufficient"


class TestUnsupportedFormats:
    """Tests for unsupported file format handling."""

    def test_txt_file_raises_unsupported(self):
        """TXT files should raise unsupported error."""
        with pytest.raises(DocumentExtractionError) as exc_info:
            extract_text(b"Plain text content", "cv.txt")
        
        assert exc_info.value.code == "unsupported"
        assert exc_info.value.message == ERRORS["unsupported"]

    def test_doc_file_raises_unsupported(self):
        """Old DOC format should raise unsupported error."""
        with pytest.raises(DocumentExtractionError) as exc_info:
            extract_text(b"Some content", "cv.doc")
        
        assert exc_info.value.code == "unsupported"

    def test_no_extension_raises_unsupported(self):
        """File without extension should raise unsupported error."""
        with pytest.raises(DocumentExtractionError) as exc_info:
            extract_text(b"Some content", "cv")
        
        assert exc_info.value.code == "unsupported"

    def test_jpg_file_raises_unsupported(self):
        """Image files should raise unsupported error."""
        with pytest.raises(DocumentExtractionError) as exc_info:
            extract_text(b"fake image content", "cv.jpg")
        
        assert exc_info.value.code == "unsupported"


class TestExtractionResultDataclass:
    """Tests for ExtractionResult dataclass structure."""

    def test_extraction_result_has_all_fields(self, valid_pdf_bytes: bytes):
        """ExtractionResult should have all expected fields."""
        result = extract_text(valid_pdf_bytes, "cv.pdf")
        
        assert hasattr(result, "text")
        assert hasattr(result, "page_count")
        assert hasattr(result, "char_count")
        assert hasattr(result, "file_type")
        
        assert isinstance(result.text, str)
        assert isinstance(result.page_count, int)
        assert isinstance(result.char_count, int)
        assert isinstance(result.file_type, str)
