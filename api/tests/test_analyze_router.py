"""Tests for /analyze router.

Tests the POST /analyze endpoint:
- Missing CV file → 400
- Missing job_description → 400
- Job description too short → 400
- Invalid file type → 400
- Valid request → 200 with SSE stream
"""

import io
import json

import pytest
from fastapi.testclient import TestClient


class TestAnalyzeEndpointValidation:
    """Tests for request validation on /analyze endpoint."""

    def test_missing_cv_file_returns_422(
        self, test_client: TestClient, job_description: str
    ):
        """Missing CV file should return 422 (FastAPI validation error)."""
        response = test_client.post(
            "/analyze",
            data={"job_description": job_description},
        )
        
        # FastAPI returns 422 for missing required form fields
        assert response.status_code == 422

    def test_missing_job_description_returns_422(
        self, test_client: TestClient, valid_pdf_bytes: bytes
    ):
        """Missing job_description should return 422."""
        response = test_client.post(
            "/analyze",
            files={"cv": ("cv.pdf", io.BytesIO(valid_pdf_bytes), "application/pdf")},
        )
        
        assert response.status_code == 422

    def test_empty_job_description_returns_error(
        self, test_client: TestClient, valid_pdf_bytes: bytes
    ):
        """Empty job_description should return validation error."""
        response = test_client.post(
            "/analyze",
            files={"cv": ("cv.pdf", io.BytesIO(valid_pdf_bytes), "application/pdf")},
            data={"job_description": ""},
        )
        
        # FastAPI returns 422 for empty form fields (validation error)
        # The code at routers/analyze.py checks with .strip() so actual empty
        # strings that pass initial validation would get 400
        assert response.status_code in (400, 422)

    def test_short_job_description_returns_400(
        self, test_client: TestClient, valid_pdf_bytes: bytes, short_job_description: str
    ):
        """Job description under 50 chars should return 400."""
        response = test_client.post(
            "/analyze",
            files={"cv": ("cv.pdf", io.BytesIO(valid_pdf_bytes), "application/pdf")},
            data={"job_description": short_job_description},
        )
        
        assert response.status_code == 400
        assert "Descripción muy corta" in response.json()["detail"]

    def test_invalid_file_type_returns_400(
        self, test_client: TestClient, job_description: str
    ):
        """Non-PDF/DOCX file should return 400."""
        response = test_client.post(
            "/analyze",
            files={"cv": ("cv.txt", io.BytesIO(b"plain text"), "text/plain")},
            data={"job_description": job_description},
        )
        
        assert response.status_code == 400
        assert "Solo se aceptan archivos PDF o DOCX" in response.json()["detail"]

    def test_oversized_file_returns_400(
        self, test_client: TestClient, job_description: str
    ):
        """File over 5MB should return 400."""
        # Create oversized content
        oversized_bytes = b"x" * (5 * 1024 * 1024 + 1)
        
        response = test_client.post(
            "/analyze",
            files={"cv": ("cv.pdf", io.BytesIO(oversized_bytes), "application/pdf")},
            data={"job_description": job_description},
        )
        
        assert response.status_code == 400
        assert "Archivo muy grande" in response.json()["detail"]


class TestAnalyzeEndpointSuccess:
    """Tests for successful /analyze requests."""

    def test_valid_pdf_returns_sse_stream(
        self, test_client: TestClient, valid_pdf_bytes: bytes, job_description: str
    ):
        """Valid PDF should return 200 with SSE stream."""
        response = test_client.post(
            "/analyze",
            files={"cv": ("cv.pdf", io.BytesIO(valid_pdf_bytes), "application/pdf")},
            data={"job_description": job_description},
        )
        
        assert response.status_code == 200
        assert response.headers["content-type"] == "text/event-stream; charset=utf-8"

    def test_valid_docx_returns_sse_stream(
        self, test_client: TestClient, valid_docx_bytes: bytes, job_description: str
    ):
        """Valid DOCX should return 200 with SSE stream."""
        docx_content_type = (
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        )
        response = test_client.post(
            "/analyze",
            files={"cv": ("cv.docx", io.BytesIO(valid_docx_bytes), docx_content_type)},
            data={"job_description": job_description},
        )
        
        assert response.status_code == 200
        assert response.headers["content-type"] == "text/event-stream; charset=utf-8"

    def test_sse_stream_has_progress_events(
        self, test_client: TestClient, valid_pdf_bytes: bytes, job_description: str
    ):
        """SSE stream should contain progress events."""
        response = test_client.post(
            "/analyze",
            files={"cv": ("cv.pdf", io.BytesIO(valid_pdf_bytes), "application/pdf")},
            data={"job_description": job_description},
        )
        
        # Parse SSE events from response
        content = response.content.decode("utf-8")
        events = [
            line.replace("data: ", "")
            for line in content.split("\n")
            if line.startswith("data: ")
        ]
        
        # Should have at least one progress event
        progress_events = [
            json.loads(e) for e in events if json.loads(e).get("type") == "progress"
        ]
        assert len(progress_events) > 0

    def test_sse_stream_has_result_event(
        self, test_client: TestClient, valid_pdf_bytes: bytes, job_description: str
    ):
        """SSE stream should end with a result event."""
        response = test_client.post(
            "/analyze",
            files={"cv": ("cv.pdf", io.BytesIO(valid_pdf_bytes), "application/pdf")},
            data={"job_description": job_description},
        )
        
        content = response.content.decode("utf-8")
        events = [
            json.loads(line.replace("data: ", ""))
            for line in content.split("\n")
            if line.startswith("data: ")
        ]
        
        # Should have exactly one result event
        result_events = [e for e in events if e.get("type") == "result"]
        assert len(result_events) == 1

    def test_result_event_has_expected_structure(
        self, test_client: TestClient, valid_pdf_bytes: bytes, job_description: str
    ):
        """Result event should have expected fields."""
        response = test_client.post(
            "/analyze",
            files={"cv": ("cv.pdf", io.BytesIO(valid_pdf_bytes), "application/pdf")},
            data={"job_description": job_description},
        )
        
        content = response.content.decode("utf-8")
        events = [
            json.loads(line.replace("data: ", ""))
            for line in content.split("\n")
            if line.startswith("data: ")
        ]
        
        result_event = next(e for e in events if e.get("type") == "result")
        
        assert "data" in result_event
        data = result_event["data"]
        assert "id" in data
        assert "result" in data
        
        result = data["result"]
        assert "score_before" in result
        assert "score_after" in result
        assert "keywords_added" in result
        assert "optimized_sections" in result
        assert "suggestions" in result


class TestAnalyzeEndpointWithAuth:
    """Tests for /analyze with authentication."""

    def test_analyze_works_without_auth(
        self, test_client: TestClient, valid_pdf_bytes: bytes, job_description: str
    ):
        """Endpoint should work without authentication (OptionalUser)."""
        response = test_client.post(
            "/analyze",
            files={"cv": ("cv.pdf", io.BytesIO(valid_pdf_bytes), "application/pdf")},
            data={"job_description": job_description},
        )
        
        assert response.status_code == 200

    def test_analyze_works_with_valid_token(
        self,
        test_client: TestClient,
        valid_pdf_bytes: bytes,
        job_description: str,
        valid_jwt_token: str,
    ):
        """Endpoint should work with valid auth token."""
        response = test_client.post(
            "/analyze",
            files={"cv": ("cv.pdf", io.BytesIO(valid_pdf_bytes), "application/pdf")},
            data={"job_description": job_description},
            headers={"Authorization": f"Bearer {valid_jwt_token}"},
        )
        
        assert response.status_code == 200


class TestAnalyzeEndpointDocumentErrors:
    """Tests for document extraction errors in /analyze."""

    def test_corrupted_pdf_returns_400(
        self, test_client: TestClient, corrupted_pdf_bytes: bytes, job_description: str
    ):
        """Corrupted PDF should return 400 with error message."""
        response = test_client.post(
            "/analyze",
            files={
                "cv": ("cv.pdf", io.BytesIO(corrupted_pdf_bytes), "application/pdf")
            },
            data={"job_description": job_description},
        )
        
        assert response.status_code == 400
        # Should get the Spanish error message
        detail = response.json()["detail"]
        assert "corrupto" in detail.lower() or "inválido" in detail.lower()

    def test_insufficient_content_pdf_returns_400(
        self,
        test_client: TestClient,
        valid_pdf_bytes_insufficient: bytes,
        job_description: str,
    ):
        """PDF with insufficient content should return 400."""
        response = test_client.post(
            "/analyze",
            files={
                "cv": (
                    "cv.pdf",
                    io.BytesIO(valid_pdf_bytes_insufficient),
                    "application/pdf",
                )
            },
            data={"job_description": job_description},
        )
        
        assert response.status_code == 400


class TestAnalyzeEndpointOptionalFields:
    """Tests for optional fields in /analyze."""

    def test_cargo_and_empresa_are_optional(
        self, test_client: TestClient, valid_pdf_bytes: bytes, job_description: str
    ):
        """cargo and empresa should be optional."""
        response = test_client.post(
            "/analyze",
            files={"cv": ("cv.pdf", io.BytesIO(valid_pdf_bytes), "application/pdf")},
            data={
                "job_description": job_description,
                "cargo": "Senior Developer",
                "empresa": "TechCorp",
            },
        )
        
        assert response.status_code == 200
