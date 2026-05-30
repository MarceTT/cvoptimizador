"""Ejecutivo template - Professional executive styling.

This template emphasizes a professional, executive appearance:
- Prominent centered name and title
- Horizontal rules separating sections
- Elegant typography with increased spacing
- Professional color scheme (darker blue)
"""

from typing import Any

from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.platypus import (
    Flowable, 
    Paragraph, 
    Spacer,
    HRFlowable,
)

from .base import sanitize_text, apply_highlights, EXECUTIVE_COLOR


class EjecutivoTemplate:
    """Executive professional template with prominent header."""
    
    name: str = "ejecutivo"
    
    def render(
        self,
        cv_data: dict[str, Any],
        styles: dict[str, ParagraphStyle],
    ) -> list[Flowable]:
        """Build Platypus story for executive template.
        
        Args:
            cv_data: Dictionary with name, contact, sections keys
            styles: Dictionary of ParagraphStyle objects
            
        Returns:
            List of Flowable objects
        """
        story: list[Flowable] = []
        
        # Prominent name (centered, larger)
        name = cv_data.get("name", "[Tu Nombre]")
        story.append(Paragraph(sanitize_text(name), styles["executive_name"]))
        
        # Title/role from first section or contact
        contact = cv_data.get("contact", "")
        # Try to extract a title from contact or first role
        title_text = self._extract_title(cv_data)
        if title_text:
            story.append(Paragraph(sanitize_text(title_text), styles["executive_title"]))
        
        # Contact line (centered)
        if contact:
            contact = contact.replace(" · ", " | ").replace("·", "|")
            contact_style = ParagraphStyle(
                "ExecutiveContact",
                fontName="Helvetica",
                fontSize=10,
                textColor=colors.HexColor("#6B7280"),
                alignment=1,  # CENTER
                spaceAfter=16,
            )
            story.append(Paragraph(sanitize_text(contact), contact_style))
        
        # Horizontal rule after header
        story.append(HRFlowable(
            width="100%",
            thickness=1.5,
            color=EXECUTIVE_COLOR,
            spaceBefore=8,
            spaceAfter=16,
        ))
        
        # Process sections
        sections = cv_data.get("sections", [])
        for i, section in enumerate(sections):
            title = section.get("title", "")
            items = section.get("items", [])
            
            if not title or not items:
                continue
            
            # Section header with horizontal rule
            story.append(Paragraph(title.upper(), styles["executive_section"]))
            
            # Process items
            for item in items:
                item_type = item.get("type", "p")
                text = item.get("text", "")
                highlights = item.get("highlights", [])
                
                if not text:
                    continue
                
                sanitized = sanitize_text(text)
                formatted = apply_highlights(sanitized, highlights)
                
                if item_type == "role":
                    # Executive style: role in bold with more presence
                    role_style = ParagraphStyle(
                        "ExecutiveRole",
                        fontName="Helvetica-Bold",
                        fontSize=11,
                        textColor=colors.HexColor("#1F2937"),
                        spaceBefore=8,
                        spaceAfter=4,
                    )
                    story.append(Paragraph(formatted, role_style))
                elif item_type == "li":
                    # Elegant bullet points
                    bullet_style = ParagraphStyle(
                        "ExecutiveBullet",
                        fontName="Helvetica",
                        fontSize=10,
                        textColor=colors.HexColor("#374151"),
                        leading=15,
                        spaceAfter=5,
                        leftIndent=16,
                        bulletIndent=4,
                    )
                    bullet_text = f"<bullet>▸</bullet> {formatted}"
                    story.append(Paragraph(bullet_text, bullet_style))
                else:
                    # Body text with increased leading
                    body_style = ParagraphStyle(
                        "ExecutiveBody",
                        fontName="Helvetica",
                        fontSize=10,
                        textColor=colors.HexColor("#374151"),
                        leading=15,
                        spaceAfter=8,
                    )
                    formatted = formatted.replace("\n", "<br/>")
                    story.append(Paragraph(formatted, body_style))
            
            # Add spacing between sections
            story.append(Spacer(1, 8))
        
        return story
    
    def _extract_title(self, cv_data: dict[str, Any]) -> str:
        """Try to extract a professional title from the CV data.
        
        Looks for a role item in the first experience section or
        a summary that might contain the title.
        """
        sections = cv_data.get("sections", [])
        
        for section in sections:
            title = section.get("title", "").lower()
            if "experiencia" in title or "experience" in title:
                items = section.get("items", [])
                for item in items:
                    if item.get("type") == "role":
                        # Extract just the job title (before company)
                        text = item.get("text", "")
                        if " - " in text:
                            return text.split(" - ")[0].strip()
                        if " en " in text:
                            return text.split(" en ")[0].strip()
                        return text[:50]  # Truncate if too long
        
        return ""
