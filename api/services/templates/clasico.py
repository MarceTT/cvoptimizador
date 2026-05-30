"""Clásico template - ATS-optimized single-column layout.

This is the default template, designed for maximum ATS compatibility:
- Single column layout (no tables or frames)
- Standard Helvetica font
- Clean, minimal styling
- Section headers in blue
"""

from typing import Any

from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Flowable, Paragraph, Spacer

from .base import sanitize_text, apply_highlights


class ClasicoTemplate:
    """Classic single-column ATS-friendly template."""
    
    name: str = "clasico"
    
    def render(
        self,
        cv_data: dict[str, Any],
        styles: dict[str, ParagraphStyle],
    ) -> list[Flowable]:
        """Build Platypus story for classic template.
        
        Args:
            cv_data: Dictionary with name, contact, sections keys
            styles: Dictionary of ParagraphStyle objects
            
        Returns:
            List of Flowable objects
        """
        story: list[Flowable] = []
        
        # Name
        name = cv_data.get("name", "[Tu Nombre]")
        story.append(Paragraph(sanitize_text(name), styles["name"]))
        
        # Contact
        contact = cv_data.get("contact", "[tu@email.com]")
        contact = contact.replace(" · ", " | ").replace("·", "|")
        story.append(Paragraph(sanitize_text(contact), styles["contact"]))
        
        story.append(Spacer(1, 8))
        
        # Process sections
        sections = cv_data.get("sections", [])
        for section in sections:
            title = section.get("title", "")
            items = section.get("items", [])
            
            if not title or not items:
                continue
            
            # Section header (uppercase for consistency)
            story.append(Paragraph(title.upper(), styles["section_header"]))
            
            # Process items
            for item in items:
                item_type = item.get("type", "p")
                text = item.get("text", "")
                highlights = item.get("highlights", [])
                
                if not text:
                    continue
                
                # Sanitize then apply highlights
                sanitized = sanitize_text(text)
                formatted = apply_highlights(sanitized, highlights)
                
                if item_type == "role":
                    story.append(Paragraph(formatted, styles["role"]))
                elif item_type == "li":
                    bullet_text = f"<bullet>&bull;</bullet> {formatted}"
                    story.append(Paragraph(bullet_text, styles["list_item"]))
                else:  # "p" or any other type
                    formatted = formatted.replace("\n", "<br/>")
                    story.append(Paragraph(formatted, styles["body"]))
        
        return story
