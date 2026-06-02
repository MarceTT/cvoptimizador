"""Moderno DOCX template - 30/70 sidebar layout with accent colors.

This template uses a modern split layout:
- 30% left sidebar with contact info and skills (dark background)
- 70% main content area with experience and education
- Cell shading via XML for sidebar background
- Still ATS-safe using tables
"""

from typing import Any

from docx import Document
from docx.shared import Pt, Inches, RGBColor
from docx.enum.table import WD_TABLE_ALIGNMENT

from .base import (
    FONT_NAME,
    PRIMARY_COLOR,
    TEXT_COLOR,
    ACCENT_COLOR,
    SIDEBAR_BG_COLOR,
    set_cell_shading,
    add_styled_paragraph,
)


class ModernoDocx:
    """Modern sidebar template with 30/70 split."""
    
    name: str = "moderno"
    
    def render(self, doc: Document, cv_data: dict[str, Any]) -> None:
        """Build DOCX content in-place for modern template.
        
        Creates a 2-column table with:
        - Left column: name, contact, skills (dark background)
        - Right column: experience, education, summary
        
        Args:
            doc: Document to mutate
            cv_data: Dictionary with name, contact, sections keys
        """
        # Create 2-column table (30/70 split)
        # A4 width is ~6.5 inches usable, so ~2 inches sidebar, ~4.5 inches main
        table = doc.add_table(rows=1, cols=2)
        table.alignment = WD_TABLE_ALIGNMENT.CENTER
        
        # Set column widths
        table.columns[0].width = Inches(2.0)
        table.columns[1].width = Inches(4.5)
        
        # Get cells
        sidebar_cell = table.rows[0].cells[0]
        main_cell = table.rows[0].cells[1]
        
        # Apply dark background to sidebar
        set_cell_shading(sidebar_cell, SIDEBAR_BG_COLOR)
        
        # Build sidebar content
        self._build_sidebar(sidebar_cell, cv_data)
        
        # Build main content
        self._build_main(main_cell, cv_data)
    
    def _build_sidebar(self, cell, cv_data: dict[str, Any]) -> None:
        """Build sidebar content (name, contact, skills).
        
        Args:
            cell: Table cell for sidebar
            cv_data: CV data dictionary
        """
        # Clear default paragraph
        cell.paragraphs[0].clear()
        
        # Name
        name = cv_data.get("name", "[Tu Nombre]")
        para = cell.paragraphs[0]
        run = para.add_run(name)
        run.font.name = FONT_NAME
        run.font.size = Pt(16)
        run.font.bold = True
        run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)  # White
        para.paragraph_format.space_after = Pt(8)
        para.paragraph_format.space_before = Pt(12)
        
        # Contact info (split by | or newlines)
        contact = cv_data.get("contact", "[tu@email.com]")
        contact_lines = contact.replace(" | ", "\n").replace("|", "\n").split("\n")
        
        for line in contact_lines:
            if line.strip():
                para = cell.add_paragraph()
                run = para.add_run(line.strip())
                run.font.name = FONT_NAME
                run.font.size = Pt(9)
                run.font.color.rgb = RGBColor(0x9C, 0xA3, 0xAF)  # Light gray
                para.paragraph_format.space_after = Pt(2)
        
        # Find and add skills section
        sections = cv_data.get("sections", [])
        for section in sections:
            title = section.get("title", "").lower()
            if "habilidad" in title or "skill" in title or "competencia" in title:
                # Section header
                para = cell.add_paragraph()
                para.paragraph_format.space_before = Pt(16)
                para.paragraph_format.space_after = Pt(6)
                run = para.add_run(section.get("title", "").upper())
                run.font.name = FONT_NAME
                run.font.size = Pt(11)
                run.font.bold = True
                run.font.color.rgb = ACCENT_COLOR
                
                # Items
                for item in section.get("items", []):
                    text = item.get("text", "")
                    if text:
                        para = cell.add_paragraph()
                        run = para.add_run(f"• {text}")
                        run.font.name = FONT_NAME
                        run.font.size = Pt(9)
                        run.font.color.rgb = RGBColor(0xFF, 0xFF, 0xFF)
                        para.paragraph_format.space_after = Pt(4)
    
    def _build_main(self, cell, cv_data: dict[str, Any]) -> None:
        """Build main content area (experience, education, summary).
        
        Args:
            cell: Table cell for main content
            cv_data: CV data dictionary
        """
        # Clear default paragraph
        cell.paragraphs[0].clear()
        
        first = True
        
        # Process non-skills sections
        sections = cv_data.get("sections", [])
        for section in sections:
            title = section.get("title", "").lower()
            
            # Skip skills (they go in sidebar)
            if "habilidad" in title or "skill" in title or "competencia" in title:
                continue
            
            items = section.get("items", [])
            if not items:
                continue
            
            # Section header
            if first:
                para = cell.paragraphs[0]
                first = False
            else:
                para = cell.add_paragraph()
            
            para.paragraph_format.space_before = Pt(12)
            para.paragraph_format.space_after = Pt(8)
            run = para.add_run(section.get("title", "").upper())
            run.font.name = FONT_NAME
            run.font.size = Pt(12)
            run.font.bold = True
            run.font.color.rgb = PRIMARY_COLOR
            
            # Items
            for item in items:
                item_type = item.get("type", "p")
                text = item.get("text", "")
                highlights = item.get("highlights", [])
                
                if not text:
                    continue
                
                para = cell.add_paragraph()
                
                if item_type == "role":
                    para.paragraph_format.space_before = Pt(6)
                    para.paragraph_format.space_after = Pt(4)
                    self._add_text_with_highlights(para, text, highlights, 11, True)
                
                elif item_type == "li":
                    para.paragraph_format.space_after = Pt(4)
                    para.paragraph_format.left_indent = Inches(0.25)
                    self._add_text_with_highlights(para, f"• {text}", highlights, 10, False)
                
                else:
                    para.paragraph_format.space_after = Pt(6)
                    self._add_text_with_highlights(para, text, highlights, 10, False)
    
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
        
        if not highlights:
            run = para.add_run(text)
            run.font.name = FONT_NAME
            run.font.size = Pt(font_size)
            run.font.bold = bold
            run.font.color.rgb = TEXT_COLOR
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
            run.font.color.rgb = TEXT_COLOR
            
            is_keyword = any(part.lower() == kw.lower() for kw in highlights)
            run.font.bold = True if is_keyword else bold
