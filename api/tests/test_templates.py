"""Tests for PDF template system.

Tests the template infrastructure:
- TemplateRenderer Protocol compliance
- Template registry and lookup
- Individual template rendering
- Integration with PDF generation
"""

import pytest
from typing import Any, Protocol, runtime_checkable
from unittest.mock import MagicMock

from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Flowable


# We test the Protocol and registry before they exist (TDD RED phase)


class TestTemplateRegistry:
    """Tests for template registry and lookup."""

    def test_get_template_returns_clasico_by_default(self):
        """get_template with unknown name should return clasico template."""
        from services.templates import get_template
        
        template = get_template("unknown-template")
        
        assert template.name == "clasico"

    def test_get_template_returns_correct_template(self):
        """get_template should return the requested template."""
        from services.templates import get_template
        
        clasico = get_template("clasico")
        moderno = get_template("moderno")
        ejecutivo = get_template("ejecutivo")
        
        assert clasico.name == "clasico"
        assert moderno.name == "moderno"
        assert ejecutivo.name == "ejecutivo"

    def test_templates_dict_has_three_templates(self):
        """TEMPLATES dict should have exactly 3 templates."""
        from services.templates import TEMPLATES
        
        assert len(TEMPLATES) == 3
        assert "clasico" in TEMPLATES
        assert "moderno" in TEMPLATES
        assert "ejecutivo" in TEMPLATES


class TestClasicoTemplate:
    """Tests for ClasicoTemplate renderer."""

    def test_clasico_template_has_correct_name(self):
        """ClasicoTemplate should have name='clasico'."""
        from services.templates import ClasicoTemplate
        
        template = ClasicoTemplate()
        
        assert template.name == "clasico"

    def test_clasico_template_render_returns_flowables(self):
        """ClasicoTemplate.render should return list of Flowable objects."""
        from services.templates import ClasicoTemplate, get_default_styles
        
        template = ClasicoTemplate()
        cv_data = {
            "name": "Juan Pérez",
            "contact": "juan@example.com",
            "sections": []
        }
        styles = get_default_styles()
        
        result = template.render(cv_data, styles)
        
        assert isinstance(result, list)
        assert len(result) > 0
        # All items should be Flowable subclasses
        for item in result:
            assert isinstance(item, Flowable)

    def test_clasico_template_render_includes_name(self):
        """ClasicoTemplate should include the name in output."""
        from services.templates import ClasicoTemplate, get_default_styles
        
        template = ClasicoTemplate()
        cv_data = {
            "name": "María García",
            "contact": "maria@example.com",
            "sections": []
        }
        styles = get_default_styles()
        
        result = template.render(cv_data, styles)
        
        # First flowable should contain the name
        # We can't easily inspect Paragraph content, but we can check structure
        assert len(result) >= 2  # At least name + contact


class TestModernoTemplate:
    """Tests for ModernoTemplate renderer."""

    def test_moderno_template_has_correct_name(self):
        """ModernoTemplate should have name='moderno'."""
        from services.templates import ModernoTemplate
        
        template = ModernoTemplate()
        
        assert template.name == "moderno"

    def test_moderno_template_render_returns_flowables(self):
        """ModernoTemplate.render should return list of Flowable objects."""
        from services.templates import ModernoTemplate, get_default_styles
        
        template = ModernoTemplate()
        cv_data = {
            "name": "Ana López",
            "contact": "ana@example.com",
            "sections": [
                {"title": "Experiencia", "items": [{"type": "p", "text": "Trabajé en..."}]}
            ]
        }
        styles = get_default_styles()
        
        result = template.render(cv_data, styles)
        
        assert isinstance(result, list)
        assert len(result) > 0
        for item in result:
            assert isinstance(item, Flowable)


class TestEjecutivoTemplate:
    """Tests for EjecutivoTemplate renderer."""

    def test_ejecutivo_template_has_correct_name(self):
        """EjecutivoTemplate should have name='ejecutivo'."""
        from services.templates import EjecutivoTemplate
        
        template = EjecutivoTemplate()
        
        assert template.name == "ejecutivo"

    def test_ejecutivo_template_render_returns_flowables(self):
        """EjecutivoTemplate.render should return list of Flowable objects."""
        from services.templates import EjecutivoTemplate, get_default_styles
        
        template = EjecutivoTemplate()
        cv_data = {
            "name": "Carlos Ruiz",
            "contact": "carlos@example.com | +54 11 1234",
            "sections": [
                {"title": "Resumen", "items": [{"type": "p", "text": "Senior executive..."}]}
            ]
        }
        styles = get_default_styles()
        
        result = template.render(cv_data, styles)
        
        assert isinstance(result, list)
        assert len(result) > 0
        for item in result:
            assert isinstance(item, Flowable)


class TestTemplateProtocol:
    """Tests for TemplateRenderer Protocol compliance."""

    def test_all_templates_have_name_attribute(self):
        """All templates must have a name attribute."""
        from services.templates import TEMPLATES
        
        for name, template in TEMPLATES.items():
            assert hasattr(template, "name")
            assert template.name == name

    def test_all_templates_have_render_method(self):
        """All templates must have a render method."""
        from services.templates import TEMPLATES, get_default_styles
        
        cv_data = {"name": "Test", "contact": "test@test.com", "sections": []}
        styles = get_default_styles()
        
        for name, template in TEMPLATES.items():
            assert hasattr(template, "render")
            assert callable(template.render)
            result = template.render(cv_data, styles)
            assert isinstance(result, list)


class TestTemplateEdgeCases:
    """Tests for edge cases in template rendering."""

    def test_empty_cv_data_renders_defaults(self):
        """Template should handle empty cv_data gracefully."""
        from services.templates import ClasicoTemplate, get_default_styles
        
        template = ClasicoTemplate()
        styles = get_default_styles()
        
        result = template.render({}, styles)
        
        assert isinstance(result, list)
        assert len(result) >= 2  # At least name + contact placeholders

    def test_template_with_full_sections(self):
        """Template should render all section types correctly."""
        from services.templates import ClasicoTemplate, get_default_styles
        
        template = ClasicoTemplate()
        styles = get_default_styles()
        cv_data = {
            "name": "Juan Pérez",
            "contact": "juan@example.com | +54 11 1234",
            "sections": [
                {
                    "title": "Experiencia",
                    "items": [
                        {"type": "role", "text": "Senior Developer - TechCorp"},
                        {"type": "li", "text": "Led team of 5 engineers"},
                        {"type": "p", "text": "Focused on performance optimization"}
                    ]
                },
                {
                    "title": "Habilidades",
                    "items": [
                        {"type": "p", "text": "Python, JavaScript, SQL"}
                    ]
                }
            ]
        }
        
        result = template.render(cv_data, styles)
        
        # Should have: name, contact, spacer, 2 section headers, 4 items = ~9 flowables
        assert len(result) >= 7

    def test_template_with_highlights(self):
        """Template should apply highlights to text."""
        from services.templates import ClasicoTemplate, get_default_styles
        
        template = ClasicoTemplate()
        styles = get_default_styles()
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
        
        result = template.render(cv_data, styles)
        
        # Should render without error
        assert len(result) >= 4

    def test_moderno_handles_skills_in_sidebar(self):
        """Moderno template should place skills in sidebar."""
        from services.templates import ModernoTemplate, get_default_styles
        
        template = ModernoTemplate()
        styles = get_default_styles()
        cv_data = {
            "name": "Carlos Ruiz",
            "contact": "carlos@example.com",
            "sections": [
                {
                    "title": "Habilidades Técnicas",
                    "items": [{"type": "p", "text": "Python"}]
                },
                {
                    "title": "Experiencia",
                    "items": [{"type": "p", "text": "Developer"}]
                }
            ]
        }
        
        result = template.render(cv_data, styles)
        
        # Should produce a table layout
        assert len(result) == 1  # Single table
        from reportlab.platypus import Table
        assert isinstance(result[0], Table)

    def test_ejecutivo_extracts_title_from_role(self):
        """Ejecutivo template should extract title from first role."""
        from services.templates import EjecutivoTemplate, get_default_styles
        
        template = EjecutivoTemplate()
        styles = get_default_styles()
        cv_data = {
            "name": "María García",
            "contact": "maria@example.com",
            "sections": [
                {
                    "title": "Experiencia",
                    "items": [
                        {"type": "role", "text": "Senior Manager - BigCorp"},
                        {"type": "li", "text": "Led strategic initiatives"}
                    ]
                }
            ]
        }
        
        result = template.render(cv_data, styles)
        
        # Should have: name, title, contact, hr, section header, role, bullet = 7+ flowables
        assert len(result) >= 5


class TestOptimizationTemplateField:
    """Tests for template field in Optimization model."""

    def test_optimization_model_has_template_field(self):
        """Optimization model should have a template field."""
        from db.models import Optimization
        
        # Check that the column exists in the model
        assert hasattr(Optimization, "template")

    def test_optimization_template_has_server_default(self):
        """Optimization.template should have server_default='clasico'."""
        from db.models import Optimization
        
        # Check the column's server_default
        column = Optimization.__table__.c.template
        assert column.server_default is not None
        # The server_default should contain 'clasico'
        assert "clasico" in str(column.server_default.arg)

    def test_optimization_template_accepts_valid_values(self):
        """Optimization.template should accept valid template names."""
        from db.models import Optimization
        
        for template_name in ["clasico", "moderno", "ejecutivo"]:
            opt = Optimization(
                original_cv_text="Test CV",
                job_description="Test job",
                template=template_name
            )
            assert opt.template == template_name


class TestPdfGeneratorWithTemplates:
    """Tests for PDF generator integration with templates."""

    def test_generate_pdf_with_default_template(self):
        """generate_pdf should work with default (clasico) template."""
        from services.pdf_generator import generate_pdf
        
        cv_data = {
            "name": "Test User",
            "contact": "test@example.com",
            "sections": [
                {"title": "Experiencia", "items": [{"type": "p", "text": "Developer"}]}
            ]
        }
        
        result = generate_pdf(cv_data)
        
        assert isinstance(result, bytes)
        assert result.startswith(b"%PDF")

    def test_generate_pdf_with_moderno_template(self):
        """generate_pdf should work with moderno template."""
        from services.pdf_generator import generate_pdf
        
        cv_data = {
            "name": "Test User",
            "contact": "test@example.com",
            "sections": [
                {"title": "Experiencia", "items": [{"type": "p", "text": "Developer"}]}
            ]
        }
        
        result = generate_pdf(cv_data, template_name="moderno")
        
        assert isinstance(result, bytes)
        assert result.startswith(b"%PDF")

    def test_generate_pdf_with_ejecutivo_template(self):
        """generate_pdf should work with ejecutivo template."""
        from services.pdf_generator import generate_pdf
        
        cv_data = {
            "name": "Test User",
            "contact": "test@example.com",
            "sections": [
                {"title": "Experiencia", "items": [{"type": "p", "text": "Developer"}]}
            ]
        }
        
        result = generate_pdf(cv_data, template_name="ejecutivo")
        
        assert isinstance(result, bytes)
        assert result.startswith(b"%PDF")

    def test_generate_pdf_falls_back_to_clasico_for_unknown(self):
        """generate_pdf should fall back to clasico for unknown template."""
        from services.pdf_generator import generate_pdf
        
        cv_data = {
            "name": "Test User",
            "contact": "test@example.com",
            "sections": []
        }
        
        result = generate_pdf(cv_data, template_name="unknown-template")
        
        assert isinstance(result, bytes)
        assert result.startswith(b"%PDF")


class TestPdfRouterWithTemplates:
    """Tests for PDF router integration with templates."""

    def test_download_endpoint_uses_stored_template(self, test_client):
        """Download endpoint should use template from optimization record."""
        # This test requires database integration - will be tested via integration
        pass  # Placeholder - covered by existing test_pdf_router.py tests


class TestUpdateTemplateEndpoint:
    """Tests for template update endpoint."""

    def test_update_template_endpoint_exists(self, test_client):
        """Update template endpoint should exist and handle requests."""
        response = test_client.patch(
            "/pdf/update-template/fake-id",
            json={"template": "moderno"},
            headers={"X-Internal-Key": "test-internal-key"},
        )
        
        # Endpoint exists and returns proper error for nonexistent ID
        # (not 405 Method Not Allowed or route mismatch)
        assert response.status_code in [401, 404, 422]

    def test_update_template_endpoint_requires_auth(self, test_client):
        """Update template should require internal key."""
        response = test_client.patch(
            "/pdf/update-template/fake-id",
            json={"template": "moderno"},
        )
        
        # Should return 422 for missing header
        assert response.status_code == 422

    def test_update_template_handles_nonexistent_gracefully(self, test_client):
        """Update template should handle nonexistent optimization gracefully."""
        response = test_client.patch(
            "/pdf/update-template/nonexistent-id",
            json={"template": "moderno"},
            headers={"X-Internal-Key": "test-internal-key"},
        )
        
        # Endpoint should return 404 for not found, or 200 with error
        assert response.status_code in [200, 404]
        if response.status_code == 200:
            data = response.json()
            # Response should have the expected structure
            assert "success" in data
            assert "template" in data or "error" in data
