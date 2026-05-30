"""PDF Generator service using ReportLab for ATS-friendly CV output.

Creates clean, professional PDFs optimized for ATS parsing:
- A4 page size with 2cm margins
- Helvetica font family (ATS-friendly)
- Section headers in blue (#2563EB)
- Supports multiple templates via Strategy Pattern
- Supports the new sections-based CV structure
"""

import io
import os
import re
from typing import Any

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

from services.templates import get_template, get_default_styles

# Supabase Storage configuration
SUPABASE_URL = os.getenv("SUPABASE_URL")
SUPABASE_SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
STORAGE_BUCKET = "cv-pdfs"

# Design constants
PRIMARY_COLOR = colors.HexColor("#2563EB")
TEXT_COLOR = colors.HexColor("#1F2937")
LIGHT_TEXT_COLOR = colors.HexColor("#6B7280")
MARGIN = 2 * cm


class PDFGenerationError(Exception):
    """Custom exception for PDF generation errors."""

    def __init__(self, message: str, code: str):
        self.message = message
        self.code = code
        super().__init__(message)


def _get_styles() -> dict[str, ParagraphStyle]:
    """Create custom paragraph styles for the CV.

    Returns:
        Dictionary of named ParagraphStyle objects
    """
    styles = getSampleStyleSheet()

    return {
        "name": ParagraphStyle(
            "CVName",
            parent=styles["Heading1"],
            fontName="Helvetica-Bold",
            fontSize=18,
            textColor=TEXT_COLOR,
            spaceAfter=4,
            alignment=TA_LEFT,
        ),
        "contact": ParagraphStyle(
            "CVContact",
            parent=styles["Normal"],
            fontName="Helvetica",
            fontSize=10,
            textColor=LIGHT_TEXT_COLOR,
            spaceAfter=12,
        ),
        "section_header": ParagraphStyle(
            "CVSectionHeader",
            parent=styles["Heading2"],
            fontName="Helvetica-Bold",
            fontSize=12,
            textColor=PRIMARY_COLOR,
            spaceBefore=16,
            spaceAfter=8,
            borderWidth=0,
            borderPadding=0,
        ),
        "role": ParagraphStyle(
            "CVRole",
            parent=styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=11,
            textColor=TEXT_COLOR,
            spaceBefore=6,
            spaceAfter=4,
        ),
        "body": ParagraphStyle(
            "CVBody",
            parent=styles["Normal"],
            fontName="Helvetica",
            fontSize=10,
            textColor=TEXT_COLOR,
            leading=14,
            spaceAfter=6,
        ),
        "list_item": ParagraphStyle(
            "CVListItem",
            parent=styles["Normal"],
            fontName="Helvetica",
            fontSize=10,
            textColor=TEXT_COLOR,
            leading=14,
            spaceAfter=4,
            leftIndent=12,
            bulletIndent=0,
        ),
    }


def _sanitize_text(text: str) -> str:
    """Sanitize text for ReportLab paragraphs.

    Escapes HTML-like characters that could break Platypus rendering.

    Args:
        text: Raw text to sanitize

    Returns:
        Sanitized text safe for Paragraph
    """
    # Replace characters that could break XML parsing
    text = text.replace("&", "&amp;")
    text = text.replace("<", "&lt;")
    text = text.replace(">", "&gt;")
    return text


def _apply_highlights(text: str, highlights: list[str]) -> str:
    """Apply bold formatting to highlighted keywords in text.

    Args:
        text: The text to process (already sanitized)
        highlights: List of keywords to make bold

    Returns:
        Text with <b> tags around highlighted keywords
    """
    if not highlights:
        return text

    result = text
    for keyword in highlights:
        # Escape the keyword for regex and sanitize it the same way as text
        safe_keyword = _sanitize_text(keyword)
        # Use word boundary matching (case-insensitive)
        pattern = re.compile(re.escape(safe_keyword), re.IGNORECASE)
        # Replace with bold version, preserving original case
        result = pattern.sub(lambda m: f"<b>{m.group(0)}</b>", result)

    return result


def generate_pdf(
    optimized_cv: dict[str, Any],
    user_name: str | None = None,
    user_email: str | None = None,
    template_name: str = "clasico",
) -> bytes:
    """Generate an ATS-friendly PDF from optimized CV content.

    Supports two formats:
    1. New sections format: {name, contact, sections: [{title, items: [{type, text, highlights}]}]}
    2. Legacy format: {summary, experience, skills}

    Args:
        optimized_cv: The cv_optimizado section from Claude analysis
        user_name: Optional name override
        user_email: Optional email override
        template_name: Template to use ("clasico", "moderno", "ejecutivo")

    Returns:
        PDF file as bytes

    Raises:
        PDFGenerationError: If PDF generation fails
    """
    try:
        # Create PDF in memory
        buffer = io.BytesIO()
        doc = SimpleDocTemplate(
            buffer,
            pagesize=A4,
            leftMargin=MARGIN,
            rightMargin=MARGIN,
            topMargin=MARGIN,
            bottomMargin=MARGIN,
        )

        # Get template and styles
        template = get_template(template_name)
        styles = get_default_styles()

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
        story: list = []

        # Check if using new sections format - use template
        if "sections" in cv_data:
            story = template.render(cv_data, styles)
        else:
            # Legacy format - use old method with clasico template styles
            _build_legacy_format(story, _get_styles(), optimized_cv, user_name, user_email)

        # Build PDF
        doc.build(story)

        # Get bytes
        pdf_bytes = buffer.getvalue()
        buffer.close()

        return pdf_bytes

    except Exception as e:
        raise PDFGenerationError(
            message=f"Error generando PDF: {str(e)}",
            code="generation_failed",
        ) from e


def _build_sections_format(
    story: list,
    styles: dict[str, ParagraphStyle],
    optimized_cv: dict[str, Any],
    user_name: str | None,
    user_email: str | None,
) -> None:
    """Build PDF content from the new sections-based format.

    Args:
        story: List to append Platypus flowables to
        styles: Dictionary of paragraph styles
        optimized_cv: CV data with sections format
        user_name: Optional name override
        user_email: Optional email override
    """
    # Name
    name = user_name or optimized_cv.get("name", "[Tu Nombre]")
    story.append(Paragraph(_sanitize_text(name), styles["name"]))

    # Contact
    contact = user_email or optimized_cv.get("contact", "[tu@email.com]")
    # Replace common separators for consistent display
    contact = contact.replace(" · ", " | ").replace("·", "|")
    story.append(Paragraph(_sanitize_text(contact), styles["contact"]))

    story.append(Spacer(1, 8))

    # Process each section
    sections = optimized_cv.get("sections", [])
    for section in sections:
        title = section.get("title", "")
        items = section.get("items", [])

        if not title or not items:
            continue

        # Section header (uppercase for consistency)
        story.append(Paragraph(title.upper(), styles["section_header"]))

        # Process items based on type
        for item in items:
            item_type = item.get("type", "p")
            text = item.get("text", "")
            highlights = item.get("highlights", [])

            if not text:
                continue

            # Sanitize text first, then apply highlights
            sanitized_text = _sanitize_text(text)
            formatted_text = _apply_highlights(sanitized_text, highlights)

            if item_type == "role":
                # Job title + company + dates - bold, slightly larger
                story.append(Paragraph(formatted_text, styles["role"]))

            elif item_type == "li":
                # Bullet point item
                bullet_text = f"<bullet>&bull;</bullet> {formatted_text}"
                story.append(Paragraph(bullet_text, styles["list_item"]))

            else:  # "p" or any other type
                # Regular paragraph
                # Convert newlines to breaks for proper rendering
                formatted_text = formatted_text.replace("\n", "<br/>")
                story.append(Paragraph(formatted_text, styles["body"]))


def _build_legacy_format(
    story: list,
    styles: dict[str, ParagraphStyle],
    optimized_cv: dict[str, Any],
    user_name: str | None,
    user_email: str | None,
) -> None:
    """Build PDF content from the legacy format (summary, experience, skills).

    Args:
        story: List to append Platypus flowables to
        styles: Dictionary of paragraph styles
        optimized_cv: CV data with legacy format
        user_name: Optional name override
        user_email: Optional email override
    """
    # Name
    name = user_name or optimized_cv.get("name", "[Tu Nombre]")
    story.append(Paragraph(_sanitize_text(name), styles["name"]))

    # Contact info
    contact_parts = []
    if user_email:
        contact_parts.append(user_email)
    elif "email" in optimized_cv:
        contact_parts.append(optimized_cv["email"])
    else:
        contact_parts.append("[tu@email.com]")

    if "phone" in optimized_cv:
        contact_parts.append(optimized_cv["phone"])
    if "linkedin" in optimized_cv:
        contact_parts.append(optimized_cv["linkedin"])

    contact_line = " | ".join(contact_parts)
    story.append(Paragraph(_sanitize_text(contact_line), styles["contact"]))

    story.append(Spacer(1, 8))

    # Summary section
    summary = optimized_cv.get("summary", "")
    if summary:
        story.append(Paragraph("RESUMEN PROFESIONAL", styles["section_header"]))
        text = _sanitize_text(summary).replace("\n", "<br/>")
        story.append(Paragraph(text, styles["body"]))

    # Experience section
    experience = optimized_cv.get("experience", "")
    if experience:
        story.append(Paragraph("EXPERIENCIA LABORAL", styles["section_header"]))
        text = _sanitize_text(experience).replace("\n", "<br/>")
        story.append(Paragraph(text, styles["body"]))

    # Skills section
    skills = optimized_cv.get("skills", "")
    if skills:
        story.append(Paragraph("HABILIDADES", styles["section_header"]))
        text = _sanitize_text(skills).replace("\n", "<br/>")
        story.append(Paragraph(text, styles["body"]))

    # Education section
    education = optimized_cv.get("education", "")
    if education:
        story.append(Paragraph("EDUCACION", styles["section_header"]))
        text = _sanitize_text(education).replace("\n", "<br/>")
        story.append(Paragraph(text, styles["body"]))


async def upload_to_storage(
    pdf_bytes: bytes,
    user_id: str,
    optimization_id: str,
) -> str:
    """Upload PDF to Supabase Storage.

    Args:
        pdf_bytes: Generated PDF content
        user_id: User ID for path organization
        optimization_id: Optimization ID for filename

    Returns:
        Storage path where PDF was uploaded

    Raises:
        PDFGenerationError: If upload fails
    """
    try:
        from supabase import create_client

        if not SUPABASE_URL or not SUPABASE_SERVICE_KEY:
            raise PDFGenerationError(
                message="Configuracion de storage incompleta",
                code="storage_config_error",
            )

        client = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)

        # Path format: {user_id}/{optimization_id}.pdf
        storage_path = f"{user_id}/{optimization_id}.pdf"

        # Upload to storage
        client.storage.from_(STORAGE_BUCKET).upload(
            path=storage_path,
            file=pdf_bytes,
            file_options={"content-type": "application/pdf"},
        )

        return storage_path

    except PDFGenerationError:
        raise
    except Exception as e:
        raise PDFGenerationError(
            message="Error subiendo PDF",
            code="upload_failed",
        ) from e


async def get_signed_url(storage_path: str, expires_in: int = 3600) -> str:
    """Generate a signed URL for PDF download.

    Args:
        storage_path: Path to the file in storage
        expires_in: URL expiration time in seconds (default: 1 hour)

    Returns:
        Signed URL for download

    Raises:
        PDFGenerationError: If URL generation fails
    """
    try:
        from supabase import create_client

        if not SUPABASE_URL or not SUPABASE_SERVICE_KEY:
            raise PDFGenerationError(
                message="Configuracion de storage incompleta",
                code="storage_config_error",
            )

        client = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)

        result = client.storage.from_(STORAGE_BUCKET).create_signed_url(
            path=storage_path,
            expires_in=expires_in,
        )

        if not result or "signedURL" not in result:
            raise PDFGenerationError(
                message="Error generando URL de descarga",
                code="signed_url_failed",
            )

        return result["signedURL"]

    except PDFGenerationError:
        raise
    except Exception as e:
        raise PDFGenerationError(
            message="Error generando URL de descarga",
            code="signed_url_failed",
        ) from e


async def delete_pdf(storage_path: str) -> bool:
    """Delete a PDF from Supabase Storage.

    Used by cleanup utilities for expired PDFs.

    Args:
        storage_path: Path to the file in storage

    Returns:
        True if deleted successfully
    """
    try:
        from supabase import create_client

        if not SUPABASE_URL or not SUPABASE_SERVICE_KEY:
            return False

        client = create_client(SUPABASE_URL, SUPABASE_SERVICE_KEY)
        client.storage.from_(STORAGE_BUCKET).remove([storage_path])

        return True

    except Exception:
        return False
