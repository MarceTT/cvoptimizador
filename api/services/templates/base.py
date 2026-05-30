"""Base Protocol and shared utilities for PDF templates."""

from typing import Protocol, Any

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT, TA_CENTER
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import Flowable


# Design constants
PRIMARY_COLOR = colors.HexColor("#2563EB")
TEXT_COLOR = colors.HexColor("#1F2937")
LIGHT_TEXT_COLOR = colors.HexColor("#6B7280")
ACCENT_COLOR = colors.HexColor("#3B82F6")  # Lighter blue for Moderno
EXECUTIVE_COLOR = colors.HexColor("#1E40AF")  # Darker blue for Ejecutivo


class TemplateRenderer(Protocol):
    """Protocol for PDF template renderers.
    
    Each template must have a name and a render method that takes
    CV data and styles, returning a list of ReportLab Flowables.
    """
    
    name: str
    
    def render(
        self,
        cv_data: dict[str, Any],
        styles: dict[str, ParagraphStyle],
    ) -> list[Flowable]:
        """Build Platypus story (list of Flowables) for this template.
        
        Args:
            cv_data: Dictionary with name, contact, sections keys
            styles: Dictionary of ParagraphStyle objects
            
        Returns:
            List of Flowable objects to build the PDF
        """
        ...


def get_default_styles() -> dict[str, ParagraphStyle]:
    """Create default paragraph styles for CV templates.
    
    Returns:
        Dictionary of named ParagraphStyle objects
    """
    base_styles = getSampleStyleSheet()
    
    return {
        "name": ParagraphStyle(
            "CVName",
            parent=base_styles["Heading1"],
            fontName="Helvetica-Bold",
            fontSize=18,
            textColor=TEXT_COLOR,
            spaceAfter=4,
            alignment=TA_LEFT,
        ),
        "contact": ParagraphStyle(
            "CVContact",
            parent=base_styles["Normal"],
            fontName="Helvetica",
            fontSize=10,
            textColor=LIGHT_TEXT_COLOR,
            spaceAfter=12,
        ),
        "section_header": ParagraphStyle(
            "CVSectionHeader",
            parent=base_styles["Heading2"],
            fontName="Helvetica-Bold",
            fontSize=12,
            textColor=PRIMARY_COLOR,
            spaceBefore=16,
            spaceAfter=8,
        ),
        "role": ParagraphStyle(
            "CVRole",
            parent=base_styles["Normal"],
            fontName="Helvetica-Bold",
            fontSize=11,
            textColor=TEXT_COLOR,
            spaceBefore=6,
            spaceAfter=4,
        ),
        "body": ParagraphStyle(
            "CVBody",
            parent=base_styles["Normal"],
            fontName="Helvetica",
            fontSize=10,
            textColor=TEXT_COLOR,
            leading=14,
            spaceAfter=6,
        ),
        "list_item": ParagraphStyle(
            "CVListItem",
            parent=base_styles["Normal"],
            fontName="Helvetica",
            fontSize=10,
            textColor=TEXT_COLOR,
            leading=14,
            spaceAfter=4,
            leftIndent=12,
            bulletIndent=0,
        ),
        # Moderno styles
        "sidebar_header": ParagraphStyle(
            "CVSidebarHeader",
            parent=base_styles["Heading2"],
            fontName="Helvetica-Bold",
            fontSize=11,
            textColor=colors.white,
            spaceBefore=12,
            spaceAfter=6,
        ),
        "sidebar_text": ParagraphStyle(
            "CVSidebarText",
            parent=base_styles["Normal"],
            fontName="Helvetica",
            fontSize=9,
            textColor=colors.white,
            leading=12,
            spaceAfter=4,
        ),
        # Ejecutivo styles
        "executive_name": ParagraphStyle(
            "CVExecutiveName",
            parent=base_styles["Heading1"],
            fontName="Helvetica-Bold",
            fontSize=24,
            textColor=EXECUTIVE_COLOR,
            spaceAfter=2,
            alignment=TA_CENTER,
        ),
        "executive_title": ParagraphStyle(
            "CVExecutiveTitle",
            parent=base_styles["Normal"],
            fontName="Helvetica",
            fontSize=14,
            textColor=LIGHT_TEXT_COLOR,
            spaceAfter=8,
            alignment=TA_CENTER,
        ),
        "executive_section": ParagraphStyle(
            "CVExecutiveSection",
            parent=base_styles["Heading2"],
            fontName="Helvetica-Bold",
            fontSize=13,
            textColor=EXECUTIVE_COLOR,
            spaceBefore=20,
            spaceAfter=10,
            borderWidth=0,
        ),
    }


def sanitize_text(text: str) -> str:
    """Sanitize text for ReportLab paragraphs.
    
    Escapes HTML-like characters that could break Platypus rendering.
    
    Args:
        text: Raw text to sanitize
        
    Returns:
        Sanitized text safe for Paragraph
    """
    text = text.replace("&", "&amp;")
    text = text.replace("<", "&lt;")
    text = text.replace(">", "&gt;")
    return text


def apply_highlights(text: str, highlights: list[str]) -> str:
    """Apply bold formatting to highlighted keywords in text.
    
    Args:
        text: The text to process (already sanitized)
        highlights: List of keywords to make bold
        
    Returns:
        Text with <b> tags around highlighted keywords
    """
    import re
    
    if not highlights:
        return text
    
    result = text
    for keyword in highlights:
        safe_keyword = sanitize_text(keyword)
        pattern = re.compile(re.escape(safe_keyword), re.IGNORECASE)
        result = pattern.sub(lambda m: f"<b>{m.group(0)}</b>", result)
    
    return result
