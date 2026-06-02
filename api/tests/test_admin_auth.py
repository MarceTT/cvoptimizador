"""Tests for admin authentication.

Tests:
- JWT-based admin auth (verify_admin_jwt, get_admin_user_from_token)
- Legacy ADMIN_EMAILS whitelist (RequireAdmin)

JWT Admin Auth Flow:
- Valid admin JWT from cookie → returns AdminUser info
- Invalid admin JWT → raises 401
- Expired admin JWT → raises 401
- Missing admin JWT → raises 401
"""

import os
import time
from unittest.mock import patch, AsyncMock, MagicMock

import jwt
import pytest
from fastapi import HTTPException, Request
from fastapi.security import HTTPAuthorizationCredentials

# Test JWT secrets
TEST_JWT_SECRET = "test-secret-key-for-testing-32bytes!"
TEST_ADMIN_JWT_SECRET = "admin-dev-secret-change-in-prod"


def create_test_token(email: str) -> str:
    """Create a valid JWT token with a specific email."""
    payload = {
        "sub": "user-123",
        "email": email,
        "iat": int(time.time()),
        "exp": int(time.time()) + 3600,
    }
    return jwt.encode(payload, TEST_JWT_SECRET, algorithm="HS256")


def create_admin_jwt_token(
    admin_id: str = "admin-123",
    email: str = "admin@example.com",
    token_type: str = "access",
    expired: bool = False,
) -> str:
    """Create a valid admin JWT token (same format as web/src/lib/admin-auth.ts)."""
    now = int(time.time())
    payload = {
        "sub": admin_id,
        "email": email,
        "type": token_type,
        "iat": now - 7200 if expired else now,
        "exp": now - 3600 if expired else now + 900,  # 15 min for access
    }
    return jwt.encode(payload, TEST_ADMIN_JWT_SECRET, algorithm="HS256")


class TestRequireAdmin:
    """Tests for RequireAdmin dependency."""

    @pytest.mark.asyncio
    async def test_admin_email_in_whitelist_returns_user(self):
        """Admin email in ADMIN_EMAILS should return AdminUser."""
        with patch.dict(os.environ, {"ADMIN_EMAILS": "admin@example.com,other@example.com"}):
            # Import after patching to pick up new env
            from middleware.auth import get_admin_user
            
            token = create_test_token("admin@example.com")
            credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)
            
            result = await get_admin_user(credentials)
            
            assert result.id == "user-123"
            assert result.email == "admin@example.com"

    @pytest.mark.asyncio
    async def test_non_admin_email_raises_403(self):
        """Non-admin email should raise 403 Forbidden."""
        with patch.dict(os.environ, {"ADMIN_EMAILS": "admin@example.com"}):
            from middleware.auth import get_admin_user
            
            token = create_test_token("user@example.com")
            credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)
            
            with pytest.raises(HTTPException) as exc_info:
                await get_admin_user(credentials)
            
            assert exc_info.value.status_code == 403
            assert "Admin access required" in exc_info.value.detail

    @pytest.mark.asyncio
    async def test_missing_token_raises_401(self):
        """Missing token should raise 401 from the underlying auth."""
        with patch.dict(os.environ, {"ADMIN_EMAILS": "admin@example.com"}):
            from middleware.auth import get_admin_user
            
            # Create an empty/invalid token
            credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials="")
            
            with pytest.raises(HTTPException) as exc_info:
                await get_admin_user(credentials)
            
            assert exc_info.value.status_code == 401

    @pytest.mark.asyncio
    async def test_empty_admin_emails_rejects_all(self):
        """Empty ADMIN_EMAILS should reject all users with 403."""
        with patch.dict(os.environ, {"ADMIN_EMAILS": ""}):
            from middleware.auth import get_admin_user
            
            token = create_test_token("admin@example.com")
            credentials = HTTPAuthorizationCredentials(scheme="Bearer", credentials=token)
            
            with pytest.raises(HTTPException) as exc_info:
                await get_admin_user(credentials)
            
            assert exc_info.value.status_code == 403


class TestParseAdminEmails:
    """Tests for admin email parsing."""

    def test_parses_comma_separated_emails(self):
        """Should parse comma-separated email list."""
        from middleware.auth import parse_admin_emails
        
        result = parse_admin_emails("admin@example.com,other@example.com")
        
        assert result == {"admin@example.com", "other@example.com"}

    def test_trims_whitespace(self):
        """Should trim whitespace around emails."""
        from middleware.auth import parse_admin_emails
        
        result = parse_admin_emails("  admin@example.com , other@example.com  ")
        
        assert result == {"admin@example.com", "other@example.com"}

    def test_empty_string_returns_empty_set(self):
        """Empty string should return empty set."""
        from middleware.auth import parse_admin_emails
        
        result = parse_admin_emails("")
        
        assert result == set()

    def test_none_returns_empty_set(self):
        """None should return empty set."""
        from middleware.auth import parse_admin_emails
        
        result = parse_admin_emails(None)
        
        assert result == set()


# =============================================================================
# NEW: JWT-BASED ADMIN AUTH TESTS
# =============================================================================


class TestVerifyAdminJwt:
    """Tests for verify_admin_jwt function (new JWT-based auth)."""

    def test_valid_token_returns_payload(self):
        """Valid admin JWT should return payload with sub and email."""
        from middleware.auth import verify_admin_jwt

        token = create_admin_jwt_token()
        result = verify_admin_jwt(token)

        assert result["sub"] == "admin-123"
        assert result["email"] == "admin@example.com"

    def test_valid_token_validates_type(self):
        """Valid token should include type field in payload."""
        from middleware.auth import verify_admin_jwt

        token = create_admin_jwt_token(token_type="access")
        result = verify_admin_jwt(token)

        assert result["type"] == "access"

    def test_invalid_token_raises_http_401(self):
        """Invalid signature should raise HTTPException 401."""
        from middleware.auth import verify_admin_jwt

        # Token signed with wrong secret
        bad_token = jwt.encode(
            {"sub": "admin-123", "email": "admin@example.com", "type": "access"},
            "wrong-secret",
            algorithm="HS256",
        )

        with pytest.raises(HTTPException) as exc_info:
            verify_admin_jwt(bad_token)

        assert exc_info.value.status_code == 401
        assert "Invalid admin token" in exc_info.value.detail

    def test_expired_token_raises_http_401(self):
        """Expired token should raise HTTPException 401."""
        from middleware.auth import verify_admin_jwt

        token = create_admin_jwt_token(expired=True)

        with pytest.raises(HTTPException) as exc_info:
            verify_admin_jwt(token)

        assert exc_info.value.status_code == 401
        assert "expired" in exc_info.value.detail.lower()

    def test_malformed_token_raises_http_401(self):
        """Malformed token string should raise HTTPException 401."""
        from middleware.auth import verify_admin_jwt

        with pytest.raises(HTTPException) as exc_info:
            verify_admin_jwt("not-a-valid-jwt")

        assert exc_info.value.status_code == 401


class TestGetAdminUserFromToken:
    """Tests for get_admin_user_from_token dependency."""

    @pytest.mark.asyncio
    async def test_valid_cookie_returns_admin_user(self):
        """Valid admin_token cookie should return AdminUser info."""
        from middleware.auth import get_admin_user_from_token

        token = create_admin_jwt_token()
        mock_request = MagicMock(spec=Request)
        mock_request.cookies = {"admin_token": token}
        mock_request.headers = {}

        result = await get_admin_user_from_token(mock_request)

        assert result.id == "admin-123"
        assert result.email == "admin@example.com"

    @pytest.mark.asyncio
    async def test_missing_cookie_raises_401(self):
        """Missing admin_token cookie should raise HTTPException 401."""
        from middleware.auth import get_admin_user_from_token

        mock_request = MagicMock(spec=Request)
        mock_request.cookies = {}
        mock_request.headers = {}

        with pytest.raises(HTTPException) as exc_info:
            await get_admin_user_from_token(mock_request)

        assert exc_info.value.status_code == 401
        assert "Admin authentication required" in exc_info.value.detail

    @pytest.mark.asyncio
    async def test_expired_cookie_raises_401(self):
        """Expired admin_token should raise HTTPException 401."""
        from middleware.auth import get_admin_user_from_token

        token = create_admin_jwt_token(expired=True)
        mock_request = MagicMock(spec=Request)
        mock_request.cookies = {"admin_token": token}
        mock_request.headers = {}

        with pytest.raises(HTTPException) as exc_info:
            await get_admin_user_from_token(mock_request)

        assert exc_info.value.status_code == 401

    @pytest.mark.asyncio
    async def test_fallback_to_authorization_header(self):
        """Should use Authorization header if cookie is missing."""
        from middleware.auth import get_admin_user_from_token

        token = create_admin_jwt_token()
        mock_request = MagicMock(spec=Request)
        mock_request.cookies = {}
        mock_request.headers = {"authorization": f"Bearer {token}"}

        result = await get_admin_user_from_token(mock_request)

        assert result.id == "admin-123"
        assert result.email == "admin@example.com"

    @pytest.mark.asyncio
    async def test_invalid_authorization_header_raises_401(self):
        """Invalid Authorization header format should raise 401."""
        from middleware.auth import get_admin_user_from_token

        mock_request = MagicMock(spec=Request)
        mock_request.cookies = {}
        mock_request.headers = {"authorization": "NotBearer token"}

        with pytest.raises(HTTPException) as exc_info:
            await get_admin_user_from_token(mock_request)

        assert exc_info.value.status_code == 401
