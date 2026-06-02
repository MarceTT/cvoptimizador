"""Ejecutivo DOCX template - Professional executive styling.

This template emphasizes a professional, executive appearance:
- Prominent centered name and title
- Horizontal rules separating sections
- Elegant typography with increased spacing
- Professional color scheme (darker blue)
"""

from typing import Any

from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH

from .base import (
    FONT_NAME,
    EXECUTIVE_COLOR,
    TEXT_COLOR,
    LIGHT_TEXT_COLOR,
    add_horizontal_rule,
)


class EjecutivoDocx:
    """Executive professional DOCX template with prominent header."""
    
    name: str = "ejecutivo"
    
    def render(self, doc: Document, cv_data: dict[str, Any]) -> None:
        """Build DOCX content in-place for executive template.
        
        Args:
            doc: Document to mutate
            cv_data: Dictionary with name, contact, sections keys
        """
        # Prominent centered name
        name = cv_data.get("name", "[Tu Nombre]")
        para = doc.add_paragraph()
        para.alignment = WD_ALIGN_PARAGRAPH.CENTER
        para.paragraph_format.space_after = Pt(2)
        run = para.add_run(name)
        run.font.name = FONT_NAME
        run.font.size = Pt(24)
        run.font.bold = True
        run.font.color.rgb = EXECUTIVE_COLOR
        
        # Try to extract and show title
        title_text = self._extract_title(cv_data)
        if title_text:
            para = doc.add_paragraph()
            para.alignment = WD_ALIGN_PARAGRAPH.CENTER
            para.paragraph_format.space_after = Pt(8)
            run = para.add_run(title_text)
            run.font.name = FONT_NAME
            run.font.size = Pt(14)
            run.font.color.rgb = LIGHT_TEXT_COLOR
        
        # Centered contact line
        contact = cv_data.get("contact", "")
        if contact:
            contact = contact.replace(" · ", " | ").replace("·", "|")
            para = doc.add_paragraph()
            para.alignment = WD_ALIGN_PARAGRAPH.CENTER
            para.paragraph_format.space_after = Pt(16)
            run = para.add_run(contact)
            run.font.name = FONT_NAME
            run.font.size = Pt(10)
            run.font.color.rgb = LIGHT_TEXT_COLOR
        
        # Horizontal rule after header
        add_horizontal_rule(doc)
        
        # Process sections
        sections = cv_data.get("sections", [])
        for section in sections:
            title = section.get("title", "")
            items = section.get("items", [])
            
            if not title or not items:
                continue
            
            # Section header
            para = doc.add_paragraph()
            para.paragraph_format.space_before = Pt(20)
            para.paragraph_format.space_after = Pt(10)
            run = para.add_run(title.upper())
            run.font.name = FONT_NAME
            run.font.size = Pt(13)
            run.font.bold = True
            run.font.color.rgb = EXECUTIVE_COLOR
            
            # Process items
            for item in items:
                item_type = item.get("type", "p")
                text = item.get("text", "")
                highlights = item.get("highlights", [])
                
                if not text:
                    continue
                
                para = doc.add_paragraph()
                
                if item_type == "role":
                    para.paragraph_format.space_before = Pt(8)
                    para.paragraph_format.space_after = Pt(4)
                    self._add_text_with_highlights(para, text, highlights, 11, True)
                
                elif item_type == "li":
                    para.paragraph_format.space_after = Pt(5)
                    para.paragraph_format.left_indent = Inches(0.3)
                    # Use elegant bullet
                    self._add_text_with_highlights(para, f"▸ {text}", highlights, 10, False)
                
                else:
                    para.paragraph_format.space_after = Pt(8)
                    self._add_text_with_highlights(para, text, highlights, 10, False)
    
    def _extract_title(self, cv_data: dict[str, Any]) -> str:
        """Try to extract a professional title from CV data.
        
        Looks for a role item in the first experience section.
        
        Args:
            cv_data: CV data dictionary
            
        Returns:
            Extracted title or empty string
        """
        sections = cv_data.get("sections", [])
        
        for section in sections:
            title = section.get("title", "").lower()
            if "experiencia" in title or "experience" in title:
                items = section.get("items", [])
                for item in items:
                    if item.get("type") == "role":
                        text = item.get("text", "")
                        # Extract job title (before company)
                        if " - " in text:
                            return text.split(" - ")[0].strip()
                        if " en " in text:
                            return text.split(" en ")[0].strip()
                        return text[:50] if len(text) > 50 else text
        
        return ""
    
    def _add_text_with_highlights(
        self,
        para,
        text: str,
        highlights: list[str],
        font_size: int,
        bold: bool,
    ) -> None:
        """Add text with highlighted keywords in bold.
        
        Args:
            para: Paragraph to add to
            text: Text content
            highlights: Keywords to bold
            font_size: Font size
            bold: Base bold setting
        """
        import re
        
        body_color = RGBColor(0x37, 0x41, 0x51)  # #374151
        
        if not highlights:
            run = para.add_run(text)
            run.font.name = FONT_NAME
            run.font.size = Pt(font_size)
            run.font.bold = bold
            run.font.color.rgb = body_color
            return
        
        # Build pattern
        pattern = "|".join(re.escape(kw) for kw in highlights)
        regex = re.compile(f"({pattern})", re.IGNORECASE)
        parts = regex.split(text)
        
        for part in parts:
            if not part:
                continue
            
            run = para.add_run(part)
            run.font.name = FONT_NAME
            run.font.size = Pt(font_size)
            run.font.color.rgb = body_color
            
            is_keyword = any(part.lower() == kw.lower() for kw in highlights)
            run.font.bold = True if is_keyword else bold
