"""Application logger service for structured logging to database.

Provides async logging functions that persist to app_logs table
for admin dashboard visibility.
"""

import logging
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from db.models import AppLog

logger = logging.getLogger(__name__)


async def log_event(
    db: AsyncSession,
    level: str,
    source: str,
    message: str,
    user_id: str | None = None,
    optimization_id: str | None = None,
    metadata: dict[str, Any] | None = None,
    request_path: str | None = None,
    request_method: str | None = None,
    response_status: int | None = None,
) -> None:
    """Log an event to the database.
    
    Args:
        db: Database session
        level: Log level (ERROR, WARN, INFO, DEBUG)
        source: Source module (e.g. 'analyze.py', 'webpay.py')
        message: Human-readable log message
        user_id: Associated user ID (optional)
        optimization_id: Associated optimization ID (optional)
        metadata: Additional JSON context (optional)
        request_path: HTTP request path (optional)
        request_method: HTTP method (optional)
        response_status: HTTP response status code (optional)
    """
    try:
        log_entry = AppLog(
            level=level.upper(),
            source=source,
            message=message,
            user_id=user_id,
            optimization_id=optimization_id,
            extra_data=metadata,
            request_path=request_path,
            request_method=request_method,
            response_status=response_status,
        )
        db.add(log_entry)
        # Don't commit - let the caller handle transaction
        await db.flush()
    except Exception as e:
        # Don't let logging failures break the app
        logger.warning(f"Failed to persist log: {e}")


async def log_info(
    db: AsyncSession,
    source: str,
    message: str,
    **kwargs: Any,
) -> None:
    """Log INFO level event."""
    await log_event(db, "INFO", source, message, **kwargs)


async def log_warn(
    db: AsyncSession,
    source: str,
    message: str,
    **kwargs: Any,
) -> None:
    """Log WARN level event."""
    await log_event(db, "WARN", source, message, **kwargs)


async def log_error(
    db: AsyncSession,
    source: str,
    message: str,
    **kwargs: Any,
) -> None:
    """Log ERROR level event."""
    await log_event(db, "ERROR", source, message, **kwargs)


async def log_debug(
    db: AsyncSession,
    source: str,
    message: str,
    **kwargs: Any,
) -> None:
    """Log DEBUG level event."""
    await log_event(db, "DEBUG", source, message, **kwargs)
