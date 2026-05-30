"""Pytest configuration and shared fixtures.

Provides test fixtures for:
- FastAPI TestClient
- Valid PDF/DOCX bytes for document extraction tests
- Mock LLM responses
- JWT tokens for auth tests
"""

import io
import json
import os
import time
from unittest.mock import patch

import jwt
import pytest
from fastapi.testclient import TestClient
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas

# Set mock mode for LLM before importing main
os.environ["USE_MOCK_LLM"] = "true"
os.environ["DEV_MODE"] = "true"
# AUTH_SECRET must be at least 32 bytes for HS256 (RFC 7518 Section 3.2)
os.environ["AUTH_SECRET"] = "test-secret-key-for-testing-32bytes!"
os.environ["INTERNAL_API_KEY"] = "test-internal-key"

from main import app


@pytest.fixture
def test_client() -> TestClient:
    """FastAPI TestClient fixture."""
    return TestClient(app)


@pytest.fixture
def valid_pdf_bytes() -> bytes:
    """Create minimal valid PDF with text content for testing.
    
    Returns bytes of a valid PDF with enough text to pass extraction validation.
    """
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=A4)
    
    # Add enough text to pass MIN_TOTAL_CHARS (200) and MIN_CHARS_PER_PAGE (100)
    text_content = """
    Juan Pérez García
    Desarrollador Senior de Software
    Buenos Aires, Argentina
    
    RESUMEN PROFESIONAL
    Desarrollador con más de 5 años de experiencia en desarrollo web y móvil.
    Experto en React, TypeScript, Node.js y arquitectura de microservicios.
    Apasionado por las buenas prácticas y el código limpio.
    
    EXPERIENCIA LABORAL
    Senior Frontend Developer - Tech Company (2020-2024)
    Lideré el desarrollo de aplicaciones React con TypeScript.
    Implementé CI/CD con GitHub Actions y testing automatizado.
    
    HABILIDADES
    React, TypeScript, Node.js, Python, PostgreSQL, Docker, AWS
    """
    
    # ReportLab text drawing
    y_position = 750
    for line in text_content.strip().split("\n"):
        c.drawString(50, y_position, line.strip())
        y_position -= 15
    
    c.showPage()
    c.save()
    
    return buffer.getvalue()


@pytest.fixture
def valid_pdf_bytes_minimal() -> bytes:
    """Create PDF with minimal text (just above threshold)."""
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=A4)
    
    # Just above 200 chars and 100 per page
    text = "A" * 250
    c.drawString(50, 750, text)
    c.showPage()
    c.save()
    
    return buffer.getvalue()


@pytest.fixture
def valid_pdf_bytes_insufficient() -> bytes:
    """Create PDF with insufficient text content."""
    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=A4)
    
    # Below 200 chars total
    text = "Short CV"
    c.drawString(50, 750, text)
    c.showPage()
    c.save()
    
    return buffer.getvalue()


@pytest.fixture
def valid_docx_bytes() -> bytes:
    """Create minimal valid DOCX with text content for testing.
    
    Returns bytes of a valid DOCX with enough text to pass extraction validation.
    """
    from docx import Document
    
    doc = Document()
    
    # Add enough text to pass MIN_TOTAL_CHARS (200)
    doc.add_heading("Juan Pérez García", 0)
    doc.add_paragraph("Desarrollador Senior de Software")
    doc.add_paragraph("Buenos Aires, Argentina")
    
    doc.add_heading("RESUMEN PROFESIONAL", level=1)
    doc.add_paragraph(
        "Desarrollador con más de 5 años de experiencia en desarrollo web y móvil. "
        "Experto en React, TypeScript, Node.js y arquitectura de microservicios. "
        "Apasionado por las buenas prácticas y el código limpio."
    )
    
    doc.add_heading("EXPERIENCIA LABORAL", level=1)
    doc.add_paragraph(
        "Senior Frontend Developer - Tech Company (2020-2024). "
        "Lideré el desarrollo de aplicaciones React con TypeScript. "
        "Implementé CI/CD con GitHub Actions y testing automatizado."
    )
    
    doc.add_heading("HABILIDADES", level=1)
    doc.add_paragraph("React, TypeScript, Node.js, Python, PostgreSQL, Docker, AWS")
    
    buffer = io.BytesIO()
    doc.save(buffer)
    return buffer.getvalue()


@pytest.fixture
def valid_docx_bytes_insufficient() -> bytes:
    """Create DOCX with insufficient text content."""
    from docx import Document
    
    doc = Document()
    doc.add_paragraph("Short CV")
    
    buffer = io.BytesIO()
    doc.save(buffer)
    return buffer.getvalue()


@pytest.fixture
def corrupted_pdf_bytes() -> bytes:
    """Return bytes that look like a PDF but are corrupted."""
    return b"%PDF-1.4 corrupted data that is not valid"


@pytest.fixture
def corrupted_docx_bytes() -> bytes:
    """Return bytes that look like a DOCX but are corrupted."""
    return b"PK\x03\x04 corrupted zip data"


@pytest.fixture
def mock_llm_response() -> dict:
    """Standard mock LLM response for testing."""
    return {
        "cv_optimizado": {
            "summary": "Desarrollador Frontend Senior con 5+ años de experiencia",
            "experience": "Senior Frontend Developer - Tech Company (2020-2024)",
            "skills": "React, TypeScript, Next.js, Node.js",
        },
        "keywords_oferta": ["React", "TypeScript", "Next.js", "testing", "CI/CD"],
        "keywords_cv_original": ["React", "TypeScript", "testing"],
        "keywords_agregadas": ["Next.js", "CI/CD"],
        "score_ats_antes": 65,
        "score_ats_despues": 92,
        "top_mejoras": [
            "Agregué Next.js en el perfil",
            "Incluí CI/CD en experiencia",
            "Destaqué años de experiencia",
        ],
    }


# JWT secret used in tests - must match AUTH_SECRET env var (32+ bytes for HS256)
TEST_JWT_SECRET = "test-secret-key-for-testing-32bytes!"


@pytest.fixture
def valid_jwt_token() -> str:
    """Create a valid JWT token for testing."""
    payload = {
        "sub": "user-123",
        "email": "test@example.com",
        "iat": int(time.time()),
        "exp": int(time.time()) + 3600,  # 1 hour from now
    }
    return jwt.encode(payload, TEST_JWT_SECRET, algorithm="HS256")


@pytest.fixture
def expired_jwt_token() -> str:
    """Create an expired JWT token for testing."""
    payload = {
        "sub": "user-123",
        "email": "test@example.com",
        "iat": int(time.time()) - 7200,  # 2 hours ago
        "exp": int(time.time()) - 3600,  # 1 hour ago (expired)
    }
    return jwt.encode(payload, TEST_JWT_SECRET, algorithm="HS256")


@pytest.fixture
def invalid_jwt_token() -> str:
    """Create a JWT token with wrong secret (also 32+ bytes to avoid warning)."""
    payload = {
        "sub": "user-123",
        "email": "test@example.com",
        "iat": int(time.time()),
        "exp": int(time.time()) + 3600,
    }
    return jwt.encode(payload, "wrong-secret-but-still-32-bytes!!", algorithm="HS256")


@pytest.fixture
def job_description() -> str:
    """Sample job description for testing."""
    return """
    Buscamos Desarrollador Frontend Senior con experiencia en:
    - React y TypeScript (mínimo 3 años)
    - Next.js para aplicaciones server-side
    - Testing con Jest y Testing Library
    - CI/CD con GitHub Actions
    - Trabajo en equipo y metodologías ágiles
    
    Ofrecemos trabajo remoto y excelentes beneficios.
    """


@pytest.fixture
def short_job_description() -> str:
    """Job description too short for validation."""
    return "Buscamos desarrollador"


@pytest.fixture
def internal_api_key() -> str:
    """Internal API key for PDF generation tests."""
    return "test-internal-key"
