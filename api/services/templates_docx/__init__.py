"""DOCX Template system for CV generation.

Provides a Strategy Pattern implementation for DOCX templates.
Each template implements DocxTemplateRenderer Protocol with a render() method
that builds Document content in-place.
"""

from .base import DocxTemplateRenderer
from .clasico import ClasicoDocx
from .moderno import ModernoDocx
from .ejecutivo import EjecutivoDocx


# Template registry - maps template names to instances
DOCX_TEMPLATES: dict[str, DocxTemplateRenderer] = {
    "clasico": ClasicoDocx(),
    "moderno": ModernoDocx(),
    "ejecutivo": EjecutivoDocx(),
}


def get_docx_template(name: str) -> DocxTemplateRenderer:
    """Get a DOCX template by name, defaulting to clasico.
    
    Args:
        name: Template name ("clasico", "moderno", "ejecutivo")
        
    Returns:
        DocxTemplateRenderer instance
    """
    return DOCX_TEMPLATES.get(name, DOCX_TEMPLATES["clasico"])


__all__ = [
    "DocxTemplateRenderer",
    "DOCX_TEMPLATES",
    "get_docx_template",
    "ClasicoDocx",
    "ModernoDocx",
    "EjecutivoDocx",
]
