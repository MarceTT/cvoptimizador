"""Clásico DOCX template - ATS-optimized single-column layout.

This is the default template, designed for maximum ATS compatibility:
- Single column layout (no tables)
- Calibri font (ATS-friendly)
- Clean, minimal styling
- Section headers in blue
- Sequential sections with heading styles
"""

from typing import Any

from docx import Document
from docx.shared import Pt

from .base import (
    FONT_NAME,
    PRIMARY_COLOR,
    TEXT_COLOR,
    LIGHT_TEXT_COLOR,
    add_styled_paragraph,
    add_bullet_item,
)


class ClasicoDocx:
    """Classic single-column ATS-friendly DOCX template."""
    
    name: str = "clasico"
    
    def render(self, doc: Document, cv_data: dict[str, Any]) -> None:
        """Build DOCX content in-place for classic template.
        
        Args:
            doc: Document to mutate
            cv_data: Dictionary with name, contact, sections keys
        """
        # Name
        name = cv_data.get("name", "[Tu Nombre]")
        add_styled_paragraph(
            doc,
            name,
            font_size=18,
            bold=True,
            color=TEXT_COLOR,
            space_after=4,
        )
        
        # Contact
        contact = cv_data.get("contact", "[tu@email.com]")
        contact = contact.replace(" · ", " | ").replace("·", "|")
        add_styled_paragraph(
            doc,
            contact,
            font_size=10,
            color=LIGHT_TEXT_COLOR,
            space_after=12,
        )
        
        # Process sections
        sections = cv_data.get("sections", [])
        for section in sections:
            title = section.get("title", "")
            items = section.get("items", [])
            
            if not title or not items:
                continue
            
            # Section header (uppercase)
            add_styled_paragraph(
                doc,
                title.upper(),
                font_size=12,
                bold=True,
                color=PRIMARY_COLOR,
                space_before=16,
                space_after=8,
            )
            
            # Process items
            for item in items:
                item_type = item.get("type", "p")
                text = item.get("text", "")
                highlights = item.get("highlights", [])
                
                if not text:
                    continue
                
                if item_type == "role":
                    # Job title - bold
                    add_styled_paragraph(
                        doc,
                        text,
                        font_size=11,
                        bold=True,
                        color=TEXT_COLOR,
                        space_before=6,
                        space_after=4,
                        bold_keywords=highlights,
                    )
                
                elif item_type == "li":
                    # Bullet point
                    add_bullet_item(doc, text, font_size=10, bold_keywords=highlights)
                
                else:  # "p" or any other type
                    # Regular paragraph
                    add_styled_paragraph(
                        doc,
                        text,
                        font_size=10,
                        color=TEXT_COLOR,
                        space_after=6,
                        bold_keywords=highlights,
                    )
