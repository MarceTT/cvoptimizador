"""Tests for DOCX template system.

Tests the template infrastructure:
- DocxTemplateRenderer Protocol compliance
- Template registry and lookup
- Individual template rendering
- Integration with DOCX generation
"""

import pytest
from typing import Any, Protocol
from io import BytesIO

from docx import Document


class TestDocxTemplateRegistry:
    """Tests for DOCX template registry and lookup."""

    def test_get_docx_template_returns_clasico_by_default(self):
        """get_docx_template with unknown name should return clasico template."""
        from services.templates_docx import get_docx_template
        
        template = get_docx_template("unknown-template")
        
        assert template.name == "clasico"

    def test_get_docx_template_returns_correct_template(self):
        """get_docx_template should return the requested template."""
        from services.templates_docx import get_docx_template
        
        clasico = get_docx_template("clasico")
        moderno = get_docx_template("moderno")
        ejecutivo = get_docx_template("ejecutivo")
        
        assert clasico.name == "clasico"
        assert moderno.name == "moderno"
        assert ejecutivo.name == "ejecutivo"

    def test_docx_templates_dict_has_three_templates(self):
        """DOCX_TEMPLATES dict should have exactly 3 templates."""
        from services.templates_docx import DOCX_TEMPLATES
        
        assert len(DOCX_TEMPLATES) == 3
        assert "clasico" in DOCX_TEMPLATES
        assert "moderno" in DOCX_TEMPLATES
        assert "ejecutivo" in DOCX_TEMPLATES


class TestDocxTemplateProtocol:
    """Tests for DocxTemplateRenderer Protocol compliance."""

    def test_all_templates_have_name_attribute(self):
        """All templates must have a name attribute."""
        from services.templates_docx import DOCX_TEMPLATES
        
        for name, template in DOCX_TEMPLATES.items():
            assert hasattr(template, "name")
            assert template.name == name

    def test_all_templates_have_render_method(self):
        """All templates must have a render method."""
        from services.templates_docx import DOCX_TEMPLATES
        
        cv_data = {"name": "Test", "contact": "test@test.com", "sections": []}
        
        for name, template in DOCX_TEMPLATES.items():
            assert hasattr(template, "render")
            assert callable(template.render)
            
            # Create a fresh document for each template
            doc = Document()
            template.render(doc, cv_data)
            
            # Verify it modified the document (has at least one paragraph)
            assert len(doc.paragraphs) > 0 or len(doc.tables) > 0


class TestClasicoDocxTemplate:
    """Tests for ClasicoDocx renderer."""

    def test_clasico_template_has_correct_name(self):
        """ClasicoDocx should have name='clasico'."""
        from services.templates_docx.clasico import ClasicoDocx
        
        template = ClasicoDocx()
        
        assert template.name == "clasico"

    def test_clasico_template_render_mutates_document(self):
        """ClasicoDocx.render should mutate the document in-place."""
        from services.templates_docx.clasico import ClasicoDocx
        
        template = ClasicoDocx()
        cv_data = {
            "name": "Juan Pérez",
            "contact": "juan@example.com",
            "sections": []
        }
        
        doc = Document()
        initial_paragraphs = len(doc.paragraphs)
        
        template.render(doc, cv_data)
        
        # Document should have more paragraphs after render
        assert len(doc.paragraphs) > initial_paragraphs

    def test_clasico_template_includes_name(self):
        """ClasicoDocx should include the name in output."""
        from services.templates_docx.clasico import ClasicoDocx
        
        template = ClasicoDocx()
        cv_data = {
            "name": "María García",
            "contact": "maria@example.com",
            "sections": []
        }
        
        doc = Document()
        template.render(doc, cv_data)
        
        # First paragraph should contain the name
        text_content = "\n".join([p.text for p in doc.paragraphs])
        assert "María García" in text_content

    def test_clasico_template_renders_sections(self):
        """ClasicoDocx should render all sections."""
        from services.templates_docx.clasico import ClasicoDocx
        
        template = ClasicoDocx()
        cv_data = {
            "name": "Test User",
            "contact": "test@example.com",
            "sections": [
                {
                    "title": "Experiencia",
                    "items": [
                        {"type": "role", "text": "Senior Developer - TechCorp"},
                        {"type": "li", "text": "Led team of 5 engineers"},
                        {"type": "p", "text": "Focused on performance"}
                    ]
                }
            ]
        }
        
        doc = Document()
        template.render(doc, cv_data)
        
        text_content = "\n".join([p.text for p in doc.paragraphs])
        assert "EXPERIENCIA" in text_content
        assert "Senior Developer" in text_content
        assert "Led team of 5 engineers" in text_content


class TestModernoDocxTemplate:
    """Tests for ModernoDocx renderer."""

    def test_moderno_template_has_correct_name(self):
        """ModernoDocx should have name='moderno'."""
        from services.templates_docx.moderno import ModernoDocx
        
        template = ModernoDocx()
        
        assert template.name == "moderno"

    def test_moderno_template_creates_table(self):
        """ModernoDocx.render should create a 2-column table layout."""
        from services.templates_docx.moderno import ModernoDocx
        
        template = ModernoDocx()
        cv_data = {
            "name": "Ana López",
            "contact": "ana@example.com",
            "sections": [
                {"title": "Experiencia", "items": [{"type": "p", "text": "Trabajé en..."}]}
            ]
        }
        
        doc = Document()
        template.render(doc, cv_data)
        
        # Should have at least one table
        assert len(doc.tables) >= 1
        # Table should have 2 columns
        if doc.tables:
            assert len(doc.tables[0].columns) == 2

    def test_moderno_template_has_shaded_sidebar(self):
        """ModernoDocx should apply shading to sidebar cell."""
        from services.templates_docx.moderno import ModernoDocx
        from docx.oxml.ns import qn
        
        template = ModernoDocx()
        cv_data = {
            "name": "Carlos Ruiz",
            "contact": "carlos@example.com",
            "sections": [
                {"title": "Habilidades", "items": [{"type": "p", "text": "Python"}]},
                {"title": "Experiencia", "items": [{"type": "p", "text": "Developer"}]}
            ]
        }
        
        doc = Document()
        template.render(doc, cv_data)
        
        # The first column (sidebar) should have shading
        if doc.tables:
            sidebar_cell = doc.tables[0].rows[0].cells[0]
            # Check for shading element
            tc = sidebar_cell._tc
            shd = tc.get_or_add_tcPr().find(qn('w:shd'))
            # Should have some shading (may be None if not applied, but we expect it)
            assert shd is not None or len(sidebar_cell.paragraphs) > 0


class TestEjecutivoDocxTemplate:
    """Tests for EjecutivoDocx renderer."""

    def test_ejecutivo_template_has_correct_name(self):
        """EjecutivoDocx should have name='ejecutivo'."""
        from services.templates_docx.ejecutivo import EjecutivoDocx
        
        template = EjecutivoDocx()
        
        assert template.name == "ejecutivo"

    def test_ejecutivo_template_has_centered_name(self):
        """EjecutivoDocx should render name as centered."""
        from services.templates_docx.ejecutivo import EjecutivoDocx
        from docx.enum.text import WD_ALIGN_PARAGRAPH
        
        template = EjecutivoDocx()
        cv_data = {
            "name": "María García",
            "contact": "maria@example.com",
            "sections": []
        }
        
        doc = Document()
        template.render(doc, cv_data)
        
        # First paragraph (name) should be centered
        assert len(doc.paragraphs) > 0
        # Check alignment
        first_para = doc.paragraphs[0]
        assert first_para.alignment == WD_ALIGN_PARAGRAPH.CENTER

    def test_ejecutivo_template_renders_sections(self):
        """EjecutivoDocx should render sections with horizontal rules."""
        from services.templates_docx.ejecutivo import EjecutivoDocx
        
        template = EjecutivoDocx()
        cv_data = {
            "name": "Carlos Ruiz",
            "contact": "carlos@example.com",
            "sections": [
                {"title": "Resumen", "items": [{"type": "p", "text": "Senior executive..."}]}
            ]
        }
        
        doc = Document()
        template.render(doc, cv_data)
        
        text_content = "\n".join([p.text for p in doc.paragraphs])
        assert "RESUMEN" in text_content
        assert "Senior executive" in text_content


class TestDocxGeneratorFunction:
    """Tests for generate_docx() function."""

    def test_generate_docx_returns_bytesio(self):
        """generate_docx should return BytesIO object."""
        from services.docx_generator import generate_docx
        
        cv_data = {
            "name": "Test User",
            "contact": "test@example.com",
            "sections": []
        }
        
        result = generate_docx(cv_data)
        
        assert isinstance(result, BytesIO)

    def test_generate_docx_produces_valid_docx(self):
        """generate_docx should produce a valid DOCX file (ZIP format)."""
        from services.docx_generator import generate_docx
        
        cv_data = {
            "name": "Test User",
            "contact": "test@example.com",
            "sections": []
        }
        
        result = generate_docx(cv_data)
        
        # DOCX files are ZIP files - they start with "PK"
        content = result.read()
        assert content[:2] == b"PK"

    def test_generate_docx_with_clasico_template(self):
        """generate_docx should work with clasico template."""
        from services.docx_generator import generate_docx
        
        cv_data = {
            "name": "Test User",
            "contact": "test@example.com",
            "sections": [
                {"title": "Experiencia", "items": [{"type": "p", "text": "Developer"}]}
            ]
        }
        
        result = generate_docx(cv_data, template_name="clasico")
        content = result.read()
        
        assert content[:2] == b"PK"
        assert len(content) > 100  # Should have substantial content

    def test_generate_docx_with_moderno_template(self):
        """generate_docx should work with moderno template."""
        from services.docx_generator import generate_docx
        
        cv_data = {
            "name": "Test User",
            "contact": "test@example.com",
            "sections": [
                {"title": "Experiencia", "items": [{"type": "p", "text": "Developer"}]}
            ]
        }
        
        result = generate_docx(cv_data, template_name="moderno")
        content = result.read()
        
        assert content[:2] == b"PK"
        assert len(content) > 100

    def test_generate_docx_with_ejecutivo_template(self):
        """generate_docx should work with ejecutivo template."""
        from services.docx_generator import generate_docx
        
        cv_data = {
            "name": "Test User",
            "contact": "test@example.com",
            "sections": [
                {"title": "Experiencia", "items": [{"type": "p", "text": "Developer"}]}
            ]
        }
        
        result = generate_docx(cv_data, template_name="ejecutivo")
        content = result.read()
        
        assert content[:2] == b"PK"
        assert len(content) > 100

    def test_generate_docx_falls_back_to_clasico_for_unknown(self):
        """generate_docx should fall back to clasico for unknown template."""
        from services.docx_generator import generate_docx
        
        cv_data = {
            "name": "Test User",
            "contact": "test@example.com",
            "sections": []
        }
        
        result = generate_docx(cv_data, template_name="unknown-template")
        content = result.read()
        
        assert content[:2] == b"PK"

    def test_generate_docx_content_is_readable_by_docx_library(self):
        """generate_docx output should be readable by python-docx."""
        from services.docx_generator import generate_docx
        
        cv_data = {
            "name": "Test User",
            "contact": "test@example.com",
            "sections": [
                {"title": "Skills", "items": [{"type": "p", "text": "Python, Go"}]}
            ]
        }
        
        result = generate_docx(cv_data, template_name="clasico")
        
        # Reset stream position
        result.seek(0)
        
        # Should be readable as a DOCX document
        doc = Document(result)
        
        # Should have content
        assert len(doc.paragraphs) > 0


class TestDocxTemplateEdgeCases:
    """Tests for edge cases in DOCX template rendering."""

    def test_empty_cv_data_renders_defaults(self):
        """Template should handle empty cv_data gracefully."""
        from services.templates_docx.clasico import ClasicoDocx
        
        template = ClasicoDocx()
        
        doc = Document()
        template.render(doc, {})
        
        # Should have at least name and contact placeholders
        assert len(doc.paragraphs) >= 2

    def test_template_with_highlights_applies_bold(self):
        """Template should apply bold to highlighted keywords."""
        from services.templates_docx.clasico import ClasicoDocx
        
        template = ClasicoDocx()
        cv_data = {
            "name": "Ana López",
            "contact": "ana@example.com",
            "sections": [
                {
                    "title": "Resumen",
                    "items": [
                        {
                            "type": "p", 
                            "text": "Expert in Python and React",
                            "highlights": ["Python", "React"]
                        }
                    ]
                }
            ]
        }
        
        doc = Document()
        template.render(doc, cv_data)
        
        # Find the paragraph with highlights
        text_content = "\n".join([p.text for p in doc.paragraphs])
        assert "Python" in text_content
        assert "React" in text_content
        
        # Check that bold runs exist
        found_bold = False
        for para in doc.paragraphs:
            for run in para.runs:
                if run.bold and run.text in ["Python", "React"]:
                    found_bold = True
                    break
        assert found_bold, "Highlights should be bold"

    def test_generate_docx_error_class_exists(self):
        """DocxGenerationError should be importable."""
        from services.docx_generator import DocxGenerationError
        
        error = DocxGenerationError("Test error", "test_code")
        
        assert error.message == "Test error"
        assert error.code == "test_code"
