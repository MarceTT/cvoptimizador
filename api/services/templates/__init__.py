"""PDF Template system for CV generation.

Provides a Strategy Pattern implementation for PDF templates.
Each template implements TemplateRenderer Protocol with a render() method
that builds a list of ReportLab Flowables.
"""

from typing import Protocol, Any

from reportlab.lib.styles import ParagraphStyle

from .base import TemplateRenderer, get_default_styles
from .clasico import ClasicoTemplate
from .moderno import ModernoTemplate
from .ejecutivo import EjecutivoTemplate


# Template registry - maps template names to instances
TEMPLATES: dict[str, TemplateRenderer] = {
    "clasico": ClasicoTemplate(),
    "moderno": ModernoTemplate(),
    "ejecutivo": EjecutivoTemplate(),
}


def get_template(name: str) -> TemplateRenderer:
    """Get a template by name, defaulting to clasico.
    
    Args:
        name: Template name ("clasico", "moderno", "ejecutivo")
        
    Returns:
        TemplateRenderer instance
    """
    return TEMPLATES.get(name, TEMPLATES["clasico"])


__all__ = [
    "TemplateRenderer",
    "TEMPLATES",
    "get_template",
    "get_default_styles",
    "ClasicoTemplate",
    "ModernoTemplate",
    "EjecutivoTemplate",
]
