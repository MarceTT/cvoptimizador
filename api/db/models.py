"""SQLAlchemy models matching Prisma schema.

These models map to the same PostgreSQL tables used by the frontend's Prisma client.
"""

from datetime import datetime, timedelta
from typing import Any

import uuid

from sqlalchemy import (
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    func,
    text,
)
from sqlalchemy.dialects.postgresql import ARRAY, JSONB
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


def generate_uuid() -> str:
    """Generate a UUID string for use as default."""
    return str(uuid.uuid4())


class Base(DeclarativeBase):
    """Base class for all models."""
    pass


# =============================================================================
# AUTH TABLES (NextAuth.js compatible)
# =============================================================================


class User(Base):
    """User model - shared with NextAuth."""
    
    __tablename__ = "users"
    
    id: Mapped[str] = mapped_column(
        Text,
        primary_key=True,
        default=generate_uuid,
    )
    email: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    trial_used_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, 
        server_default=func.now(),
        nullable=False,
    )
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    
    # NextAuth optional fields
    name: Mapped[str | None] = mapped_column(String, nullable=True)
    email_verified: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    image: Mapped[str | None] = mapped_column(String, nullable=True)
    
    # Relationships - use lazy="raise" to prevent implicit loading
    optimizations: Mapped[list["Optimization"]] = relationship(
        back_populates="user",
        lazy="raise",
    )
    payments: Mapped[list["Payment"]] = relationship(
        back_populates="user",
        lazy="raise",
    )


class Account(Base):
    """OAuth account - NextAuth compatible."""
    
    __tablename__ = "accounts"
    
    id: Mapped[str] = mapped_column(
        Text,
        primary_key=True,
        default=generate_uuid,
    )
    user_id: Mapped[str] = mapped_column(
        Text,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    type: Mapped[str] = mapped_column(String, nullable=False)
    provider: Mapped[str] = mapped_column(String, nullable=False)
    provider_account_id: Mapped[str] = mapped_column(String, nullable=False)
    refresh_token: Mapped[str | None] = mapped_column(Text, nullable=True)
    access_token: Mapped[str | None] = mapped_column(Text, nullable=True)
    expires_at: Mapped[int | None] = mapped_column(Integer, nullable=True)
    token_type: Mapped[str | None] = mapped_column(String, nullable=True)
    scope: Mapped[str | None] = mapped_column(String, nullable=True)
    id_token: Mapped[str | None] = mapped_column(Text, nullable=True)
    session_state: Mapped[str | None] = mapped_column(String, nullable=True)
    
    # Relationships
    user: Mapped["User"] = relationship(lazy="raise")


class Session(Base):
    """Session model - NextAuth compatible."""
    
    __tablename__ = "sessions"
    
    id: Mapped[str] = mapped_column(
        Text,
        primary_key=True,
        default=generate_uuid,
    )
    session_token: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    user_id: Mapped[str] = mapped_column(
        Text,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
    )
    expires: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    
    # Relationships
    user: Mapped["User"] = relationship(lazy="raise")


class VerificationToken(Base):
    """Verification token - NextAuth compatible."""
    
    __tablename__ = "verification_tokens"
    
    identifier: Mapped[str] = mapped_column(String, primary_key=True)
    token: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    expires: Mapped[datetime] = mapped_column(DateTime, nullable=False)


# =============================================================================
# BUSINESS TABLES
# =============================================================================


class Optimization(Base):
    """CV optimization record."""
    
    __tablename__ = "optimizations"
    __table_args__ = (
        Index("idx_opt_user", "user_id"),
        Index("idx_opt_expires", "expires_at"),
        Index("idx_opt_status", "status"),
    )
    
    id: Mapped[str] = mapped_column(
        Text,
        primary_key=True,
        default=generate_uuid,
    )
    user_id: Mapped[str | None] = mapped_column(
        Text,
        ForeignKey("users.id"),
        nullable=True,
    )
    original_cv_text: Mapped[str] = mapped_column(Text, nullable=False)
    job_description: Mapped[str] = mapped_column(Text, nullable=False)
    cargo: Mapped[str | None] = mapped_column(String, nullable=True)
    empresa: Mapped[str | None] = mapped_column(String, nullable=True)
    optimized_cv_json: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    score_before: Mapped[int | None] = mapped_column(Integer, nullable=True)
    score_after: Mapped[int | None] = mapped_column(Integer, nullable=True)
    keywords_added: Mapped[list[str]] = mapped_column(
        ARRAY(String),
        nullable=False,
        server_default=text("'{}'::text[]"),
    )
    keywords_existing: Mapped[list[str]] = mapped_column(
        ARRAY(String),
        nullable=False,
        server_default=text("'{}'::text[]"),
    )
    keywords_missing: Mapped[list[str]] = mapped_column(
        ARRAY(String),
        nullable=False,
        server_default=text("'{}'::text[]"),
    )
    suggestions: Mapped[list[str]] = mapped_column(
        ARRAY(String),
        nullable=False,
        server_default=text("'{}'::text[]"),
    )
    pdf_storage_path: Mapped[str | None] = mapped_column(String, nullable=True)
    template: Mapped[str] = mapped_column(String, nullable=False, default="clasico", server_default=text("'clasico'"))
    status: Mapped[str] = mapped_column(String, nullable=False, server_default=text("'pending'"))
    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.now(),
        nullable=False,
    )
    expires_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=text("now() + interval '7 days'"),
        nullable=False,
    )
    
    # LLM cost tracking columns
    tokens_input: Mapped[int | None] = mapped_column(Integer, nullable=True)
    tokens_output: Mapped[int | None] = mapped_column(Integer, nullable=True)
    llm_cost_usd: Mapped[float | None] = mapped_column(Numeric(10, 6), nullable=True)
    llm_duration_ms: Mapped[int | None] = mapped_column(Integer, nullable=True)
    llm_model: Mapped[str | None] = mapped_column(Text, nullable=True)
    
    # Relationships - use lazy="raise" to prevent implicit loading
    user: Mapped["User | None"] = relationship(back_populates="optimizations", lazy="raise")
    payments: Mapped[list["Payment"]] = relationship(
        back_populates="optimization",
        lazy="raise",
    )


class Payment(Base):
    """Payment record for optimizations."""
    
    __tablename__ = "payments"
    __table_args__ = (
        Index("idx_pay_opt", "optimization_id"),
        Index("idx_pay_user", "user_id"),
        Index("idx_pay_status", "status"),
    )
    
    id: Mapped[str] = mapped_column(
        Text,
        primary_key=True,
        default=generate_uuid,
    )
    optimization_id: Mapped[str | None] = mapped_column(
        Text,
        ForeignKey("optimizations.id"),
        nullable=True,
    )
    user_id: Mapped[str | None] = mapped_column(
        Text,
        ForeignKey("users.id"),
        nullable=True,
    )
    amount: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("2990"))
    currency: Mapped[str] = mapped_column(String, nullable=False, server_default=text("'CLP'"))
    webpay_token: Mapped[str | None] = mapped_column(String, nullable=True)
    webpay_order: Mapped[str | None] = mapped_column(String, nullable=True)
    status: Mapped[str] = mapped_column(String, nullable=False, server_default=text("'pending'"))
    idempotency_key: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.now(),
        nullable=False,
    )
    confirmed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    
    # Relationships - use lazy="raise" to prevent implicit loading
    optimization: Mapped["Optimization | None"] = relationship(back_populates="payments", lazy="raise")
    user: Mapped["User | None"] = relationship(back_populates="payments", lazy="raise")


class RateLimit(Base):
    """Rate limiting tracker."""
    
    __tablename__ = "rate_limits"
    
    key: Mapped[str] = mapped_column(String, primary_key=True)
    count: Mapped[int] = mapped_column(Integer, nullable=False, server_default=text("1"))
    window_start: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.now(),
        nullable=False,
    )


# =============================================================================
# ADMIN AUTH (Separate from NextAuth - JWT-based)
# =============================================================================


class AdminUser(Base):
    """Admin user for JWT-based admin authentication."""
    
    __tablename__ = "admin_users"
    
    id: Mapped[str] = mapped_column(String, primary_key=True)
    email: Mapped[str] = mapped_column(String, unique=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String, nullable=False)
    refresh_token_hash: Mapped[str | None] = mapped_column(String, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.now(),
        nullable=False,
    )
    last_login_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


# =============================================================================
# APPLICATION LOGS
# =============================================================================


class AppLog(Base):
    """Application log entry for admin dashboard."""
    
    __tablename__ = "app_logs"
    __table_args__ = (
        Index("idx_logs_timestamp", "timestamp"),
        Index("idx_logs_level", "level"),
        Index("idx_logs_source", "source"),
    )
    
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        server_default=func.now(),
        nullable=False,
    )
    level: Mapped[str] = mapped_column(String, nullable=False)  # ERROR, WARN, INFO, DEBUG
    source: Mapped[str] = mapped_column(String, nullable=False)  # e.g. 'analyze.py'
    message: Mapped[str] = mapped_column(Text, nullable=False)
    user_id: Mapped[str | None] = mapped_column(
        Text,
        ForeignKey("users.id"),
        nullable=True,
    )
    optimization_id: Mapped[str | None] = mapped_column(
        Text,
        ForeignKey("optimizations.id"),
        nullable=True,
    )
    extra_data: Mapped[dict[str, Any] | None] = mapped_column(JSONB, name="metadata", nullable=True)
    request_path: Mapped[str | None] = mapped_column(String, nullable=True)
    request_method: Mapped[str | None] = mapped_column(String, nullable=True)
    response_status: Mapped[int | None] = mapped_column(Integer, nullable=True)
