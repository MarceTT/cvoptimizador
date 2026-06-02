"""DOCX Generator service using python-docx for ATS-friendly CV output.

Creates clean, professional DOCX files optimized for ATS parsing:
- A4-like page format
- Calibri font family (ATS-friendly)
- Supports multiple templates via Strategy Pattern
- Compatible with MS Word, Google Docs, LibreOffice
"""

from io import BytesIO
from typing import Any

from docx import Document
from docx.shared import Inches, Pt
from docx.enum.section import WD_ORIENT

from services.templates_docx import get_docx_template


class DocxGenerationError(Exception):
    """Custom exception for DOCX generation errors."""

    def __init__(self, message: str, code: str):
        self.message = message
        self.code = code
        super().__init__(message)


def generate_docx(
    optimized_cv: dict[str, Any],
    user_name: str | None = None,
    user_email: str | None = None,
    template_name: str = "clasico",
) -> BytesIO:
    """Generate an ATS-friendly DOCX from optimized CV content.

    Args:
        optimized_cv: The cv_optimizado section from Claude analysis
        user_name: Optional name override
        user_email: Optional email override
        template_name: Template to use ("clasico", "moderno", "ejecutivo")

    Returns:
        BytesIO containing the DOCX file

    Raises:
        DocxGenerationError: If DOCX generation fails
    """
    try:
        # Create DOCX document
        doc = Document()
        
        # Set up page margins (similar to A4 with 2cm margins)
        for section in doc.sections:
            section.page_width = Inches(8.27)  # A4 width
            section.page_height = Inches(11.69)  # A4 height
            section.left_margin = Inches(0.79)  # ~2cm
            section.right_margin = Inches(0.79)
            section.top_margin = Inches(0.79)
            section.bottom_margin = Inches(0.79)
        
        # Get template
        template = get_docx_template(template_name)
        
        # Prepare CV data with overrides
        cv_data = dict(optimized_cv)
        if user_name:
            cv_data["name"] = user_name
        if user_email:
            # Add email to contact if not present
            contact = cv_data.get("contact", "")
            if user_email not in contact:
                cv_data["contact"] = user_email if not contact else f"{user_email} | {contact}"
        
        # Build document content using template
        template.render(doc, cv_data)
        
        # Save to BytesIO
        buffer = BytesIO()
        doc.save(buffer)
        buffer.seek(0)
        
        return buffer

    except Exception as e:
        raise DocxGenerationError(
            message=f"Error generando DOCX: {str(e)}",
            code="generation_failed",
        ) from e
