"""JWT validation middleware for FastAPI.

Validates JWTs issued by NextAuth and extracts user information
for use in API endpoints.
"""

import os
from typing import Annotated

import jwt
from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

# NextAuth JWT secret (same as AUTH_SECRET in Next.js)
AUTH_SECRET = os.getenv("AUTH_SECRET")

# In dev mode, allow a fallback secret
DEV_MODE = os.getenv("DEV_MODE", "false").lower() == "true" or not AUTH_SECRET

if not AUTH_SECRET:
    AUTH_SECRET = "dev-secret-key-change-in-production"
    print("WARNING: Using development AUTH_SECRET - do not use in production!")

# JWT algorithm used by NextAuth
JWT_ALGORITHM = "HS256"

security = HTTPBearer()


class TokenPayload(BaseModel):
    """Decoded JWT payload from NextAuth."""

    sub: str  # User ID
    email: str
    iat: int  # Issued at
    exp: int  # Expiration


class CurrentUser(BaseModel):
    """Authenticated user information."""

    id: str
    email: str


def decode_token(token: str) -> TokenPayload:
    """Decode and validate a JWT token.

    Args:
        token: The JWT string to decode

    Returns:
        TokenPayload with user information

    Raises:
        HTTPException: If token is invalid or expired
    """
    try:
        payload = jwt.decode(
            token,
            AUTH_SECRET,
            algorithms=[JWT_ALGORITHM],
            options={"require": ["sub", "email", "exp"]},
        )
        return TokenPayload(**payload)
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token expirado",
            headers={"WWW-Authenticate": "Bearer"},
        )
    except jwt.InvalidTokenError as e:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail=f"Token inválido: {e}",
            headers={"WWW-Authenticate": "Bearer"},
        )


async def get_current_user(
    credentials: Annotated[HTTPAuthorizationCredentials, Depends(security)],
) -> CurrentUser:
    """Dependency to get the current authenticated user.

    Usage:
        @app.get("/protected")
        async def protected_route(user: CurrentUser = Depends(get_current_user)):
            return {"user_id": user.id}
    """
    token_data = decode_token(credentials.credentials)
    return CurrentUser(id=token_data.sub, email=token_data.email)


async def get_optional_user(
    credentials: Annotated[
        HTTPAuthorizationCredentials | None, Depends(HTTPBearer(auto_error=False))
    ],
) -> CurrentUser | None:
    """Dependency to get the current user if authenticated, None otherwise.

    Useful for endpoints that work with or without authentication.
    """
    if credentials is None:
        return None

    try:
        token_data = decode_token(credentials.credentials)
        return CurrentUser(id=token_data.sub, email=token_data.email)
    except HTTPException:
        return None


# Type aliases for cleaner endpoint signatures
AuthenticatedUser = Annotated[CurrentUser, Depends(get_current_user)]
RequiredUser = AuthenticatedUser  # Alias for clarity
OptionalUser = Annotated[CurrentUser | None, Depends(get_optional_user)]


# =============================================================================
# ADMIN AUTH (JWT-based)
# =============================================================================

# Separate secret for admin tokens (matches web/src/lib/admin-auth.ts)
ADMIN_JWT_SECRET = os.getenv("ADMIN_JWT_SECRET", "admin-dev-secret-change-in-prod")


class AdminTokenPayload(BaseModel):
    """Decoded admin JWT payload."""

    sub: str  # Admin user ID
    email: str
    type: str  # "access" or "refresh"


class AdminUser(BaseModel):
    """Authenticated admin user information."""

    id: str
    email: str


def verify_admin_jwt(token: str) -> dict:
    """Verify an admin JWT token and return the payload.

    Args:
        token: The admin JWT string to decode

    Returns:
        dict with sub, email, type

    Raises:
        HTTPException 401: If token is invalid or expired
    """
    try:
        payload = jwt.decode(
            token,
            ADMIN_JWT_SECRET,
            algorithms=[JWT_ALGORITHM],
        )
        return payload
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin token expired",
        )
    except jwt.InvalidTokenError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid admin token",
        )


async def get_admin_user_from_token(
    request: "Request",
) -> AdminUser:
    """Dependency to get admin user from admin_token cookie (or Authorization header).

    Validates admin JWT issued by the Next.js admin auth system.

    Args:
        request: FastAPI Request object

    Returns:
        AdminUser with id and email

    Raises:
        HTTPException 401: If token is missing, invalid, or expired
    """
    # Try cookie first (primary)
    token = request.cookies.get("admin_token")

    # Fallback to Authorization header
    if not token:
        auth_header = request.headers.get("authorization", "")
        if auth_header.startswith("Bearer "):
            token = auth_header[7:]

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Admin authentication required",
        )

    # Verify and decode
    payload = verify_admin_jwt(token)

    return AdminUser(id=payload["sub"], email=payload["email"])


# Type alias for the new JWT-based admin auth
RequireAdminJwt = Annotated[AdminUser, Depends(get_admin_user_from_token)]


# =============================================================================
# ADMIN AUTH (Legacy email whitelist - deprecated)
# =============================================================================


def parse_admin_emails(value: str | None) -> set[str]:
    """Parse comma-separated admin emails from env var.

    Args:
        value: Comma-separated email list or None

    Returns:
        Set of normalized admin emails
    """
    if not value:
        return set()
    return {email.strip() for email in value.split(",") if email.strip()}


async def get_admin_user(
    credentials: Annotated[HTTPAuthorizationCredentials, Depends(security)],
) -> CurrentUser:
    """Dependency to get the current user if they are an admin.

    Validates:
    1. User is authenticated (valid JWT)
    2. User email is in ADMIN_EMAILS whitelist

    Returns:
        CurrentUser if admin

    Raises:
        HTTPException 401: Not authenticated
        HTTPException 403: Not an admin
    """
    # First verify authentication (raises 401 if invalid)
    token_data = decode_token(credentials.credentials)
    user = CurrentUser(id=token_data.sub, email=token_data.email)

    # Then check admin whitelist
    admin_emails = parse_admin_emails(os.getenv("ADMIN_EMAILS", ""))
    if user.email not in admin_emails:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required",
        )

    return user


# Admin type alias
AdminUser = Annotated[CurrentUser, Depends(get_admin_user)]
RequireAdmin = AdminUser  # Alias for clarity
