"""Tests for auth middleware.

Tests JWT validation:
- Valid token → returns CurrentUser
- Expired token → raises 401
- Invalid token → raises 401
- Missing token for optional → returns None
"""

import time

import jwt
import pytest
from fastapi import HTTPException

from middleware.auth import (
    CurrentUser,
    TokenPayload,
    decode_token,
    get_current_user,
    get_optional_user,
)


class TestDecodeToken:
    """Tests for decode_token function."""

    def test_valid_token_returns_payload(self, valid_jwt_token: str):
        """Valid token should return TokenPayload."""
        result = decode_token(valid_jwt_token)
        
        assert isinstance(result, TokenPayload)
        assert result.sub == "user-123"
        assert result.email == "test@example.com"

    def test_valid_token_has_timestamps(self, valid_jwt_token: str):
        """Valid token should have iat and exp timestamps."""
        result = decode_token(valid_jwt_token)
        
        assert result.iat > 0
        assert result.exp > result.iat

    def test_expired_token_raises_401(self, expired_jwt_token: str):
        """Expired token should raise HTTPException with 401."""
        with pytest.raises(HTTPException) as exc_info:
            decode_token(expired_jwt_token)
        
        assert exc_info.value.status_code == 401
        assert "expirado" in exc_info.value.detail.lower()

    def test_invalid_token_raises_401(self, invalid_jwt_token: str):
        """Token with wrong secret should raise HTTPException with 401."""
        with pytest.raises(HTTPException) as exc_info:
            decode_token(invalid_jwt_token)
        
        assert exc_info.value.status_code == 401
        assert "inválido" in exc_info.value.detail.lower()

    def test_malformed_token_raises_401(self):
        """Malformed token string should raise HTTPException with 401."""
        with pytest.raises(HTTPException) as exc_info:
            decode_token("not-a-valid-jwt-token")
        
        assert exc_info.value.status_code == 401

    def test_empty_token_raises_401(self):
        """Empty token should raise HTTPException with 401."""
        with pytest.raises(HTTPException) as exc_info:
            decode_token("")
        
        assert exc_info.value.status_code == 401


class TestDecodeTokenMissingClaims:
    """Tests for token claim validation."""

    def test_missing_sub_raises_401(self):
        """Token without 'sub' claim should raise 401."""
        payload = {
            "email": "test@example.com",
            "iat": int(time.time()),
            "exp": int(time.time()) + 3600,
        }
        token = jwt.encode(payload, "test-secret-key-for-testing-32bytes!", algorithm="HS256")
        
        with pytest.raises(HTTPException) as exc_info:
            decode_token(token)
        
        assert exc_info.value.status_code == 401

    def test_missing_email_raises_401(self):
        """Token without 'email' claim should raise 401."""
        payload = {
            "sub": "user-123",
            "iat": int(time.time()),
            "exp": int(time.time()) + 3600,
        }
        token = jwt.encode(payload, "test-secret-key-for-testing-32bytes!", algorithm="HS256")
        
        with pytest.raises(HTTPException) as exc_info:
            decode_token(token)
        
        assert exc_info.value.status_code == 401

    def test_missing_exp_raises_401(self):
        """Token without 'exp' claim should raise 401."""
        payload = {
            "sub": "user-123",
            "email": "test@example.com",
            "iat": int(time.time()),
        }
        token = jwt.encode(payload, "test-secret-key-for-testing-32bytes!", algorithm="HS256")
        
        with pytest.raises(HTTPException) as exc_info:
            decode_token(token)
        
        assert exc_info.value.status_code == 401


class TestGetCurrentUser:
    """Tests for get_current_user dependency."""

    @pytest.mark.asyncio
    async def test_valid_credentials_returns_current_user(self, valid_jwt_token: str):
        """Valid credentials should return CurrentUser."""
        from fastapi.security import HTTPAuthorizationCredentials
        
        credentials = HTTPAuthorizationCredentials(
            scheme="Bearer", credentials=valid_jwt_token
        )
        
        result = await get_current_user(credentials)
        
        assert isinstance(result, CurrentUser)
        assert result.id == "user-123"
        assert result.email == "test@example.com"

    @pytest.mark.asyncio
    async def test_expired_credentials_raises_401(self, expired_jwt_token: str):
        """Expired credentials should raise 401."""
        from fastapi.security import HTTPAuthorizationCredentials
        
        credentials = HTTPAuthorizationCredentials(
            scheme="Bearer", credentials=expired_jwt_token
        )
        
        with pytest.raises(HTTPException) as exc_info:
            await get_current_user(credentials)
        
        assert exc_info.value.status_code == 401


class TestGetOptionalUser:
    """Tests for get_optional_user dependency."""

    @pytest.mark.asyncio
    async def test_valid_credentials_returns_current_user(self, valid_jwt_token: str):
        """Valid credentials should return CurrentUser."""
        from fastapi.security import HTTPAuthorizationCredentials
        
        credentials = HTTPAuthorizationCredentials(
            scheme="Bearer", credentials=valid_jwt_token
        )
        
        result = await get_optional_user(credentials)
        
        assert isinstance(result, CurrentUser)
        assert result.id == "user-123"

    @pytest.mark.asyncio
    async def test_none_credentials_returns_none(self):
        """None credentials should return None."""
        result = await get_optional_user(None)
        
        assert result is None

    @pytest.mark.asyncio
    async def test_invalid_credentials_returns_none(self, invalid_jwt_token: str):
        """Invalid credentials should return None (not raise)."""
        from fastapi.security import HTTPAuthorizationCredentials
        
        credentials = HTTPAuthorizationCredentials(
            scheme="Bearer", credentials=invalid_jwt_token
        )
        
        result = await get_optional_user(credentials)
        
        assert result is None

    @pytest.mark.asyncio
    async def test_expired_credentials_returns_none(self, expired_jwt_token: str):
        """Expired credentials should return None (not raise)."""
        from fastapi.security import HTTPAuthorizationCredentials
        
        credentials = HTTPAuthorizationCredentials(
            scheme="Bearer", credentials=expired_jwt_token
        )
        
        result = await get_optional_user(credentials)
        
        assert result is None


class TestCurrentUserModel:
    """Tests for CurrentUser Pydantic model."""

    def test_current_user_has_id_and_email(self):
        """CurrentUser should have id and email fields."""
        user = CurrentUser(id="user-123", email="test@example.com")
        
        assert user.id == "user-123"
        assert user.email == "test@example.com"


class TestTokenPayloadModel:
    """Tests for TokenPayload Pydantic model."""

    def test_token_payload_has_all_fields(self):
        """TokenPayload should have all expected fields."""
        payload = TokenPayload(
            sub="user-123",
            email="test@example.com",
            iat=1234567890,
            exp=1234571490,
        )
        
        assert payload.sub == "user-123"
        assert payload.email == "test@example.com"
        assert payload.iat == 1234567890
        assert payload.exp == 1234571490
