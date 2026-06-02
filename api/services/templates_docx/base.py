"""Base Protocol and shared utilities for DOCX templates.

Provides the DocxTemplateRenderer Protocol that all DOCX templates must implement,
plus shared utility functions for document building.
"""

import re
from typing import Protocol, Any

from docx import Document
from docx.shared import Pt, RGBColor, Inches
from docx.oxml.ns import qn, nsmap
from docx.oxml import OxmlElement


# Design constants - Calibri for ATS friendliness
FONT_NAME = "Calibri"
PRIMARY_COLOR = RGBColor(0x25, 0x63, 0xEB)  # #2563EB
TEXT_COLOR = RGBColor(0x1F, 0x29, 0x37)  # #1F2937
LIGHT_TEXT_COLOR = RGBColor(0x6B, 0x72, 0x80)  # #6B7280
ACCENT_COLOR = RGBColor(0x3B, 0x82, 0xF6)  # #3B82F6
EXECUTIVE_COLOR = RGBColor(0x1E, 0x40, 0xAF)  # #1E40AF
SIDEBAR_BG_COLOR = "1F2937"  # Dark gray for sidebar background


class DocxTemplateRenderer(Protocol):
    """Protocol for DOCX template renderers.
    
    Each template must have a name and a render method that mutates
    a Document object in-place.
    """
    
    name: str
    
    def render(self, doc: Document, cv_data: dict[str, Any]) -> None:
        """Build DOCX content in-place. Mutates doc.
        
        Args:
            doc: python-docx Document to mutate
            cv_data: Dictionary with name, contact, sections keys
        """
        ...


def add_styled_paragraph(
    doc: Document,
    text: str,
    style: str = "Normal",
    font_size: int = 11,
    font_name: str = FONT_NAME,
    bold: bool = False,
    color: RGBColor | None = None,
    space_after: int | None = None,
    space_before: int | None = None,
    bold_keywords: list[str] | None = None,
) -> None:
    """Add a paragraph with optional keyword bolding via runs.
    
    Args:
        doc: Document to add paragraph to
        text: Text content
        style: Paragraph style name (default: "Normal")
        font_size: Font size in points
        font_name: Font family name
        bold: Whether entire paragraph is bold
        color: Font color as RGBColor
        space_after: Space after paragraph in points
        space_before: Space before paragraph in points
        bold_keywords: List of keywords to make bold (case-insensitive)
    """
    para = doc.add_paragraph()
    para.style = style
    
    if space_after is not None:
        para.paragraph_format.space_after = Pt(space_after)
    if space_before is not None:
        para.paragraph_format.space_before = Pt(space_before)
    
    if bold_keywords:
        # Split text and apply bold to keywords
        _add_text_with_highlights(para, text, bold_keywords, font_size, font_name, color, bold)
    else:
        run = para.add_run(text)
        run.font.name = font_name
        run.font.size = Pt(font_size)
        run.font.bold = bold
        if color:
            run.font.color.rgb = color


def _add_text_with_highlights(
    para,
    text: str,
    keywords: list[str],
    font_size: int,
    font_name: str,
    color: RGBColor | None,
    base_bold: bool,
) -> None:
    """Add text to paragraph with keywords highlighted as bold.
    
    Args:
        para: Paragraph to add runs to
        text: Full text
        keywords: Keywords to make bold
        font_size: Font size in points
        font_name: Font family
        color: Text color
        base_bold: Whether non-keyword text should also be bold
    """
    if not keywords:
        run = para.add_run(text)
        run.font.name = font_name
        run.font.size = Pt(font_size)
        run.font.bold = base_bold
        if color:
            run.font.color.rgb = color
        return
    
    # Build regex pattern for all keywords (case-insensitive)
    pattern = "|".join(re.escape(kw) for kw in keywords)
    regex = re.compile(f"({pattern})", re.IGNORECASE)
    
    # Split by keywords, keeping the delimiters
    parts = regex.split(text)
    
    for part in parts:
        if not part:
            continue
        
        run = para.add_run(part)
        run.font.name = font_name
        run.font.size = Pt(font_size)
        if color:
            run.font.color.rgb = color
        
        # Check if this part matches any keyword (case-insensitive)
        is_keyword = any(part.lower() == kw.lower() for kw in keywords)
        run.font.bold = True if is_keyword else base_bold


def set_cell_shading(cell, hex_color: str) -> None:
    """Apply background color to table cell via XML.
    
    python-docx lacks native cell shading API, so we use direct XML manipulation.
    
    Args:
        cell: Table cell to shade
        hex_color: Color as hex string without # (e.g., "1F2937")
    """
    # Get or create the cell properties element
    tc = cell._tc
    tcPr = tc.get_or_add_tcPr()
    
    # Create shading element
    shd = OxmlElement('w:shd')
    shd.set(qn('w:fill'), hex_color)
    shd.set(qn('w:val'), 'clear')
    
    # Remove existing shading if present
    existing = tcPr.find(qn('w:shd'))
    if existing is not None:
        tcPr.remove(existing)
    
    tcPr.append(shd)


def add_horizontal_rule(doc: Document) -> None:
    """Add a paragraph with bottom border (visual horizontal rule).
    
    Args:
        doc: Document to add rule to
    """
    para = doc.add_paragraph()
    para.paragraph_format.space_after = Pt(12)
    para.paragraph_format.space_before = Pt(8)
    
    # Add bottom border via XML
    pPr = para._p.get_or_add_pPr()
    pBdr = OxmlElement('w:pBdr')
    bottom = OxmlElement('w:bottom')
    bottom.set(qn('w:val'), 'single')
    bottom.set(qn('w:sz'), '12')  # 1.5pt (size in eighths of a point)
    bottom.set(qn('w:space'), '1')
    bottom.set(qn('w:color'), '1E40AF')  # Executive blue
    pBdr.append(bottom)
    pPr.append(pBdr)


def add_bullet_item(
    doc: Document,
    text: str,
    font_size: int = 10,
    bold_keywords: list[str] | None = None,
) -> None:
    """Add a bullet point item.
    
    Args:
        doc: Document to add to
        text: Bullet text
        font_size: Font size
        bold_keywords: Keywords to make bold
    """
    para = doc.add_paragraph(style="List Bullet")
    para.paragraph_format.space_after = Pt(4)
    para.paragraph_format.left_indent = Inches(0.25)
    
    if bold_keywords:
        _add_text_with_highlights(para, text, bold_keywords, font_size, FONT_NAME, TEXT_COLOR, False)
    else:
        run = para.add_run(text)
        run.font.name = FONT_NAME
        run.font.size = Pt(font_size)
        run.font.color.rgb = TEXT_COLOR
