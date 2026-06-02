"""User management endpoints."""

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, EmailStr
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from db import get_db, User
from middleware.auth import RequiredUser, OptionalUser

router = APIRouter(prefix="/users", tags=["users"])


# =============================================================================
# SCHEMAS
# =============================================================================


class UserResponse(BaseModel):
    """User response schema."""
    id: str
    email: str
    trial_used: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class GetOrCreateUserRequest(BaseModel):
    """Request to get or create a user by email."""
    email: EmailStr


class TrialStatusResponse(BaseModel):
    """Trial status response."""
    trial_used: bool
    trial_used_at: datetime | None


# =============================================================================
# ENDPOINTS
# =============================================================================


@router.post("", response_model=UserResponse)
async def get_or_create_user(
    request: GetOrCreateUserRequest,
    db: AsyncSession = Depends(get_db),
) -> UserResponse:
    """Get or create a user by email.
    
    Used by NextAuth during sign-in to ensure user exists in DB.
    """
    # Check if user exists
    result = await db.execute(
        select(User).where(User.email == request.email, User.deleted_at.is_(None))
    )
    user = result.scalar_one_or_none()
    
    if user:
        return UserResponse(
            id=user.id,
            email=user.email,
            trial_used=user.trial_used_at is not None,
            created_at=user.created_at,
        )
    
    # Create new user
    user = User(email=request.email)
    db.add(user)
    await db.flush()
    
    return UserResponse(
        id=user.id,
        email=user.email,
        trial_used=False,
        created_at=user.created_at,
    )


@router.get("/me", response_model=UserResponse)
async def get_current_user(
    user: RequiredUser,
    db: AsyncSession = Depends(get_db),
) -> UserResponse:
    """Get the current authenticated user."""
    result = await db.execute(select(User).where(User.id == user.id))
    db_user = result.scalar_one_or_none()
    
    if not db_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado",
        )
    
    return UserResponse(
        id=db_user.id,
        email=db_user.email,
        trial_used=db_user.trial_used_at is not None,
        created_at=db_user.created_at,
    )


@router.get("/me/trial", response_model=TrialStatusResponse)
async def get_trial_status(
    user: RequiredUser,
    db: AsyncSession = Depends(get_db),
) -> TrialStatusResponse:
    """Check if the current user has used their free trial."""
    result = await db.execute(
        select(User.trial_used_at).where(User.id == user.id)
    )
    trial_used_at = result.scalar_one_or_none()
    
    return TrialStatusResponse(
        trial_used=trial_used_at is not None,
        trial_used_at=trial_used_at,
    )


@router.post("/me/trial/use", response_model=TrialStatusResponse)
async def mark_trial_used(
    user: RequiredUser,
    db: AsyncSession = Depends(get_db),
) -> TrialStatusResponse:
    """Mark the current user's trial as used."""
    result = await db.execute(select(User).where(User.id == user.id))
    db_user = result.scalar_one_or_none()
    
    if not db_user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado",
        )
    
    if db_user.trial_used_at is None:
        db_user.trial_used_at = datetime.utcnow()
    
    return TrialStatusResponse(
        trial_used=True,
        trial_used_at=db_user.trial_used_at,
    )
