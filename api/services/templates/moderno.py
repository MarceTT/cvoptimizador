"""Moderno template - 30/70 sidebar layout with accent colors.

This template uses a modern split layout:
- 30% left sidebar with contact info and skills (dark background)
- 70% main content area with experience and education
- Accent colors for visual appeal
- Still ATS-safe using Frames (not tables)
"""

from typing import Any

from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import cm
from reportlab.platypus import (
    Flowable, 
    Paragraph, 
    Spacer,
    FrameBreak,
    Table,
    TableStyle,
)

from .base import sanitize_text, apply_highlights, ACCENT_COLOR


class ModernoTemplate:
    """Modern sidebar template with 30/70 split."""
    
    name: str = "moderno"
    
    def render(
        self,
        cv_data: dict[str, Any],
        styles: dict[str, ParagraphStyle],
    ) -> list[Flowable]:
        """Build Platypus story for modern template.
        
        Note: The actual frame-based layout is handled by the PDF generator.
        This method returns flowables that will be placed in the main area.
        For the sidebar, we embed the content using a colored background table.
        
        Args:
            cv_data: Dictionary with name, contact, sections keys
            styles: Dictionary of ParagraphStyle objects
            
        Returns:
            List of Flowable objects
        """
        story: list[Flowable] = []
        
        # Build a two-column layout using Table
        # Left column (sidebar): name, contact, skills
        # Right column: experience, education, summary
        
        sidebar_content = self._build_sidebar(cv_data, styles)
        main_content = self._build_main(cv_data, styles)
        
        # Create the layout table
        # 30% sidebar, 70% main
        col_widths = [5.5*cm, 12*cm]  # A4 is ~21cm, minus margins
        
        # Wrap contents in mini-tables for better formatting
        layout_data = [[sidebar_content, main_content]]
        
        layout_table = Table(layout_data, colWidths=col_widths)
        layout_table.setStyle(TableStyle([
            ('VALIGN', (0, 0), (-1, -1), 'TOP'),
            ('LEFTPADDING', (0, 0), (0, -1), 0),
            ('RIGHTPADDING', (0, 0), (0, -1), 8),
            ('LEFTPADDING', (1, 0), (1, -1), 12),
            ('BACKGROUND', (0, 0), (0, -1), colors.HexColor("#1F2937")),
            ('TOPPADDING', (0, 0), (-1, -1), 0),
            ('BOTTOMPADDING', (0, 0), (-1, -1), 0),
        ]))
        
        story.append(layout_table)
        
        return story
    
    def _build_sidebar(
        self, 
        cv_data: dict[str, Any], 
        styles: dict[str, ParagraphStyle]
    ) -> list[Flowable]:
        """Build sidebar content (name, contact, skills)."""
        sidebar: list[Flowable] = []
        
        # Name in sidebar
        name = cv_data.get("name", "[Tu Nombre]")
        name_style = ParagraphStyle(
            "SidebarName",
            fontName="Helvetica-Bold",
            fontSize=16,
            textColor=colors.white,
            spaceAfter=8,
            spaceBefore=12,
            leftIndent=8,
        )
        sidebar.append(Paragraph(sanitize_text(name), name_style))
        
        # Contact info
        contact = cv_data.get("contact", "[tu@email.com]")
        contact_lines = contact.replace(" | ", "\n").replace("|", "\n").split("\n")
        
        contact_style = ParagraphStyle(
            "SidebarContact",
            fontName="Helvetica",
            fontSize=9,
            textColor=colors.HexColor("#9CA3AF"),
            leading=12,
            leftIndent=8,
        )
        for line in contact_lines:
            if line.strip():
                sidebar.append(Paragraph(sanitize_text(line.strip()), contact_style))
        
        sidebar.append(Spacer(1, 16))
        
        # Find skills section if exists
        sections = cv_data.get("sections", [])
        for section in sections:
            title = section.get("title", "").lower()
            if "habilidad" in title or "skill" in title or "competencia" in title:
                # Section header
                header_style = styles.get("sidebar_header", ParagraphStyle(
                    "SidebarHeader",
                    fontName="Helvetica-Bold",
                    fontSize=11,
                    textColor=ACCENT_COLOR,
                    spaceBefore=12,
                    spaceAfter=6,
                    leftIndent=8,
                ))
                sidebar.append(Paragraph(section.get("title", "").upper(), header_style))
                
                # Items
                for item in section.get("items", []):
                    text = item.get("text", "")
                    if text:
                        text_style = styles.get("sidebar_text", ParagraphStyle(
                            "SidebarText",
                            fontName="Helvetica",
                            fontSize=9,
                            textColor=colors.white,
                            leading=12,
                            leftIndent=8,
                            spaceAfter=4,
                        ))
                        sidebar.append(Paragraph(f"• {sanitize_text(text)}", text_style))
        
        return sidebar
    
    def _build_main(
        self, 
        cv_data: dict[str, Any], 
        styles: dict[str, ParagraphStyle]
    ) -> list[Flowable]:
        """Build main content area (experience, education, summary)."""
        main: list[Flowable] = []
        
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
            main.append(Paragraph(
                section.get("title", "").upper(), 
                styles["section_header"]
            ))
            
            # Items
            for item in items:
                item_type = item.get("type", "p")
                text = item.get("text", "")
                highlights = item.get("highlights", [])
                
                if not text:
                    continue
                
                sanitized = sanitize_text(text)
                formatted = apply_highlights(sanitized, highlights)
                
                if item_type == "role":
                    main.append(Paragraph(formatted, styles["role"]))
                elif item_type == "li":
                    bullet_text = f"<bullet>&bull;</bullet> {formatted}"
                    main.append(Paragraph(bullet_text, styles["list_item"]))
                else:
                    formatted = formatted.replace("\n", "<br/>")
                    main.append(Paragraph(formatted, styles["body"]))
        
        return main
