"""Tests for /pdf router (DOCX generation).

Tests the POST /pdf/generate endpoint:
- Missing X-Internal-Key → 422 (FastAPI validation)
- Invalid X-Internal-Key → 401
- Valid request → 200 with success=true

Note: The endpoint names are kept for API compatibility but now generate DOCX.
"""

import pytest
from fastapi.testclient import TestClient


class TestPDFGenerateValidation:
    """Tests for request validation on /pdf/generate."""

    def test_missing_internal_key_returns_422(
        self, test_client: TestClient, mock_llm_response: dict
    ):
        """Missing X-Internal-Key header should return 422."""
        response = test_client.post(
            "/pdf/generate",
            json={
                "optimization_id": "test-123",
                "user_id": "user-456",
                "optimized_cv": mock_llm_response["cv_optimizado"],
            },
        )
        
        # FastAPI returns 422 for missing required headers
        assert response.status_code == 422

    def test_invalid_internal_key_returns_401(
        self, test_client: TestClient, mock_llm_response: dict
    ):
        """Invalid X-Internal-Key should return 401."""
        response = test_client.post(
            "/pdf/generate",
            json={
                "optimization_id": "test-123",
                "user_id": "user-456",
                "optimized_cv": mock_llm_response["cv_optimizado"],
            },
            headers={"X-Internal-Key": "wrong-key"},
        )
        
        assert response.status_code == 401
        assert response.json()["detail"] == "Token inválido"

    def test_missing_required_body_fields_returns_422(
        self, test_client: TestClient, internal_api_key: str
    ):
        """Missing required body fields should return 422."""
        response = test_client.post(
            "/pdf/generate",
            json={
                # Missing optimization_id, user_id, optimized_cv
            },
            headers={"X-Internal-Key": internal_api_key},
        )
        
        assert response.status_code == 422


class TestPDFGenerateSuccess:
    """Tests for successful DOCX generation."""

    def test_valid_request_generates_docx(
        self, test_client: TestClient, mock_llm_response: dict, internal_api_key: str
    ):
        """Valid request should generate DOCX successfully."""
        response = test_client.post(
            "/pdf/generate",
            json={
                "optimization_id": "test-123",
                "user_id": "user-456",
                "optimized_cv": mock_llm_response["cv_optimizado"],
                "user_name": "Test User",
                "user_email": "test@example.com",
            },
            headers={"X-Internal-Key": internal_api_key},
        )
        
        assert response.status_code == 200
        data = response.json()
        
        # DOCX generation should succeed
        assert data["success"] is True
        assert "storage_path" in data
        assert data["storage_path"].endswith(".docx")

    def test_valid_request_without_user_info(
        self, test_client: TestClient, mock_llm_response: dict, internal_api_key: str
    ):
        """Request without user_name/user_email should work."""
        response = test_client.post(
            "/pdf/generate",
            json={
                "optimization_id": "test-123",
                "user_id": "user-456",
                "optimized_cv": mock_llm_response["cv_optimizado"],
            },
            headers={"X-Internal-Key": internal_api_key},
        )
        
        assert response.status_code == 200
        assert response.json()["success"] is True

    def test_empty_optimized_cv_still_works(
        self, test_client: TestClient, internal_api_key: str
    ):
        """Request with empty optimized_cv should still generate DOCX."""
        response = test_client.post(
            "/pdf/generate",
            json={
                "optimization_id": "test-123",
                "user_id": "user-456",
                "optimized_cv": {},
            },
            headers={"X-Internal-Key": internal_api_key},
        )
        
        assert response.status_code == 200
        assert response.json()["success"] is True


class TestPDFGenerateResponseModel:
    """Tests for response model structure."""

    def test_response_has_success_field(
        self, test_client: TestClient, mock_llm_response: dict, internal_api_key: str
    ):
        """Response should always have success field."""
        response = test_client.post(
            "/pdf/generate",
            json={
                "optimization_id": "test-123",
                "user_id": "user-456",
                "optimized_cv": mock_llm_response["cv_optimizado"],
            },
            headers={"X-Internal-Key": internal_api_key},
        )
        
        data = response.json()
        assert "success" in data
        assert isinstance(data["success"], bool)

    def test_failed_response_has_error(
        self, test_client: TestClient, mock_llm_response: dict, internal_api_key: str
    ):
        """Failed response should have error field."""
        # In test environment, storage always fails
        response = test_client.post(
            "/pdf/generate",
            json={
                "optimization_id": "test-123",
                "user_id": "user-456",
                "optimized_cv": mock_llm_response["cv_optimizado"],
            },
            headers={"X-Internal-Key": internal_api_key},
        )
        
        data = response.json()
        if not data["success"]:
            assert "error" in data
            assert data["error"] is not None


class TestPDFGenerateDocxOutput:
    """Tests for DOCX output specifics."""

    def test_generate_returns_docx_storage_path(
        self, test_client: TestClient, mock_llm_response: dict, internal_api_key: str
    ):
        """Generate endpoint should return .docx storage path."""
        response = test_client.post(
            "/pdf/generate",
            json={
                "optimization_id": "test-123",
                "user_id": "user-456",
                "optimized_cv": mock_llm_response["cv_optimizado"],
            },
            headers={"X-Internal-Key": internal_api_key},
        )
        
        data = response.json()
        assert data["success"] is True
        assert data["storage_path"].endswith(".docx")
        assert "test-123" in data["storage_path"]

    def test_docx_generation_error_returns_failure(
        self, test_client: TestClient, internal_api_key: str
    ):
        """DOCX generation error should return success=false with error message."""
        from unittest.mock import patch
        from services.docx_generator import DocxGenerationError
        
        with patch(
            "routers.pdf.generate_docx",
            side_effect=DocxGenerationError("Generation error", "generation_error"),
        ):
            response = test_client.post(
                "/pdf/generate",
                json={
                    "optimization_id": "test-123",
                    "user_id": "user-456",
                    "optimized_cv": {"name": "Test"},
                },
                headers={"X-Internal-Key": internal_api_key},
            )
            
            data = response.json()
            assert data["success"] is False
            assert data["error"] == "Generation error"
