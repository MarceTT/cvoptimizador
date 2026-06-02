"""Admin dashboard endpoints.

Protected by JWT-based admin authentication.
"""

from datetime import datetime, timedelta, UTC
from enum import Enum
from typing import Literal

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel
from sqlalchemy import case, func, select, text, or_
from sqlalchemy.ext.asyncio import AsyncSession

from db import get_db, Optimization, Payment, User
from db.models import AppLog
from middleware.auth import RequireAdminJwt

router = APIRouter(prefix="/admin", tags=["admin"])


# =============================================================================
# SCHEMAS
# =============================================================================


class RangeEnum(str, Enum):
    """Valid date range values."""
    h24 = "24h"
    d7 = "7d"
    d30 = "30d"
    d90 = "90d"


# Mapping from range enum to hours
RANGE_HOURS = {
    RangeEnum.h24: 24,
    RangeEnum.d7: 168,
    RangeEnum.d30: 720,
    RangeEnum.d90: 2160,
}


class MetricsResponse(BaseModel):
    """Admin metrics response."""
    total_users: int
    total_optimizations: int
    optimizations_completed: int
    total_revenue_clp: int
    conversion_rate: float  # completed/total as percentage
    period: str


class ActivityItem(BaseModel):
    """Recent activity item."""
    id: str
    user_email: str | None
    cargo: str | None
    score_before: int | None
    score_after: int | None
    created_at: datetime


class TopCargoItem(BaseModel):
    """Top cargo count item."""
    cargo: str
    count: int


# =============================================================================
# HELPERS
# =============================================================================


def get_cutoff(range_val: RangeEnum) -> datetime:
    """Calculate the cutoff datetime for a given range.
    
    Returns a naive datetime (no timezone) to match the DB column type.
    """
    hours = RANGE_HOURS.get(range_val, 720)  # Default 30d
    return datetime.utcnow() - timedelta(hours=hours)


# =============================================================================
# ENDPOINTS
# =============================================================================


@router.get("/metrics", response_model=MetricsResponse)
async def get_metrics(
    request: Request,
    admin: RequireAdminJwt,
    db: AsyncSession = Depends(get_db),
    range: RangeEnum = Query(default=RangeEnum.d30, description="Time range filter"),
) -> MetricsResponse:
    """Get admin dashboard metrics.
    
    Returns aggregated KPIs:
    - total_users: Count of all non-deleted users
    - total_optimizations: Count of optimizations in period
    - optimizations_completed: Count of completed optimizations in period
    - total_revenue_clp: Sum of authorized payments in period
    - conversion_rate: Percentage of completed/total optimizations
    """
    cutoff = get_cutoff(range)
    
    # Total users (all time, non-deleted)
    total_users = await db.scalar(
        select(func.count(User.id)).where(User.deleted_at.is_(None))
    ) or 0
    
    # Total optimizations in period
    total_opts = await db.scalar(
        select(func.count(Optimization.id)).where(
            Optimization.created_at >= cutoff
        )
    ) or 0
    
    # Completed optimizations in period
    completed = await db.scalar(
        select(func.count(Optimization.id)).where(
            Optimization.status == "completed",
            Optimization.created_at >= cutoff,
        )
    ) or 0
    
    # Revenue in period (authorized payments)
    revenue = await db.scalar(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            Payment.status == "authorized",
            Payment.created_at >= cutoff,
        )
    ) or 0
    
    # Conversion rate
    conversion_rate = (completed / total_opts * 100) if total_opts > 0 else 0.0
    
    return MetricsResponse(
        total_users=total_users,
        total_optimizations=total_opts,
        optimizations_completed=completed,
        total_revenue_clp=revenue,
        conversion_rate=round(conversion_rate, 2),
        period=range.value,
    )


@router.get("/activity", response_model=list[ActivityItem])
async def get_activity(
    request: Request,
    admin: RequireAdminJwt,
    db: AsyncSession = Depends(get_db),
    limit: int = Query(default=10, ge=1, le=100, description="Number of items to return"),
) -> list[ActivityItem]:
    """Get recent optimization activity.
    
    Returns the most recent optimizations with user info,
    ordered by created_at DESC.
    """
    # Query with outer join to user
    result = await db.execute(
        select(Optimization, User.email)
        .join(User, Optimization.user_id == User.id, isouter=True)
        .order_by(Optimization.created_at.desc())
        .limit(limit)
    )
    
    items = []
    for row in result:
        opt = row[0]
        user_email = row[1]
        items.append(ActivityItem(
            id=opt.id,
            user_email=user_email,
            cargo=opt.cargo,
            score_before=opt.score_before,
            score_after=opt.score_after,
            created_at=opt.created_at,
        ))
    
    return items


@router.get("/top-cargos", response_model=list[TopCargoItem])
async def get_top_cargos(
    request: Request,
    admin: RequireAdminJwt,
    db: AsyncSession = Depends(get_db),
    limit: int = Query(default=10, ge=1, le=50, description="Number of cargos to return"),
) -> list[TopCargoItem]:
    """Get most optimized job titles.
    
    Returns cargos grouped by count, ordered DESC.
    """
    result = await db.execute(
        select(
            Optimization.cargo,
            func.count(Optimization.id).label("count")
        )
        .where(Optimization.cargo.isnot(None))
        .group_by(Optimization.cargo)
        .order_by(text("count DESC"))
        .limit(limit)
    )
    
    items = []
    for row in result:
        items.append(TopCargoItem(
            cargo=row[0],
            count=row[1],
        ))
    
    return items


# =============================================================================
# EXTENDED METRICS SCHEMAS
# =============================================================================


class UserMetrics(BaseModel):
    """User-related metrics."""
    total: int
    paid: int
    new_30d: int
    active_7d: int
    churn_30d: float


class OptimizationMetrics(BaseModel):
    """Optimization-related metrics."""
    total_24h: int
    error_rate: float
    avg_duration_ms: float | None


class LLMMetrics(BaseModel):
    """LLM cost metrics."""
    cost_24h_usd: float
    cost_avg_usd: float
    tokens_input_24h: int
    tokens_output_24h: int


class PaymentMetrics(BaseModel):
    """Payment-related metrics."""
    revenue_30d_clp: int
    approval_rate: float
    rejected_30d: int
    pending: int


class OverviewResponse(BaseModel):
    """Complete overview response."""
    users: UserMetrics
    optimizations: OptimizationMetrics
    llm: LLMMetrics
    payments: PaymentMetrics


class FunnelResponse(BaseModel):
    """Conversion funnel response."""
    period_days: int
    registered: int
    optimized: int
    paid: int
    conversion_register_to_optimize: float
    conversion_optimize_to_pay: float


class PaginatedMeta(BaseModel):
    """Pagination metadata."""
    page: int
    limit: int
    total: int
    total_pages: int


class UserListItem(BaseModel):
    """User item for admin list."""
    id: str
    email: str
    name: str | None
    created_at: datetime
    trial_used_at: datetime | None
    optimization_count: int
    total_revenue_clp: int


class UserListResponse(BaseModel):
    """Paginated user list response."""
    data: list[UserListItem]
    meta: PaginatedMeta


class OptimizationListItem(BaseModel):
    """Optimization item for admin list."""
    id: str
    user_email: str | None
    cargo: str | None
    empresa: str | None
    status: str
    score_before: int | None
    score_after: int | None
    tokens_input: int | None
    tokens_output: int | None
    llm_cost_usd: float | None
    llm_duration_ms: int | None
    llm_model: str | None
    created_at: datetime


class OptimizationListResponse(BaseModel):
    """Paginated optimization list response."""
    data: list[OptimizationListItem]
    meta: PaginatedMeta


class PaymentListItem(BaseModel):
    """Payment item for admin list."""
    id: str
    user_email: str | None
    optimization_id: str | None
    amount: int
    currency: str
    status: str
    webpay_order: str | None
    created_at: datetime
    confirmed_at: datetime | None


class PaymentListResponse(BaseModel):
    """Paginated payment list response."""
    data: list[PaymentListItem]
    meta: PaginatedMeta


class LatencyBucket(BaseModel):
    """Latency histogram bucket."""
    bucket: str
    count: int


class TokensHourly(BaseModel):
    """Hourly token usage."""
    hour: str
    tokens_input: int
    tokens_output: int


class RevenueDailyItem(BaseModel):
    """Daily revenue item."""
    date: str
    revenue_clp: int
    transaction_count: int


# =============================================================================
# LOGS SCHEMAS
# =============================================================================


class LogItem(BaseModel):
    """Log entry for admin list."""
    id: int
    timestamp: datetime
    level: str
    source: str
    message: str
    user_id: str | None
    optimization_id: str | None
    metadata: dict | None
    request_path: str | None
    request_method: str | None
    response_status: int | None


class LogListResponse(BaseModel):
    """Paginated log list response."""
    logs: list[LogItem]
    total: int
    page: int
    pages: int


class LogStatsResponse(BaseModel):
    """Log statistics response."""
    total_24h: int
    errors_24h: int
    errors_delta: float  # % change vs previous 24h
    warnings_24h: int
    uptime_30d: float  # % of time without errors


class LogVolumeItem(BaseModel):
    """Hourly log volume item."""
    hour: str
    count_2xx: int
    count_4xx: int
    count_5xx: int


class LogVolumeResponse(BaseModel):
    """Log volume response."""
    hourly: list[LogVolumeItem]


# =============================================================================
# EXTENDED METRICS ENDPOINTS
# =============================================================================


@router.get("/metrics/overview", response_model=OverviewResponse)
async def get_overview(
    request: Request,
    admin: RequireAdminJwt,
    db: AsyncSession = Depends(get_db),
) -> OverviewResponse:
    """Get complete admin overview metrics.
    
    Aggregates user, optimization, LLM, and payment metrics.
    """
    now = datetime.utcnow()
    cutoff_24h = now - timedelta(hours=24)
    cutoff_7d = now - timedelta(days=7)
    cutoff_30d = now - timedelta(days=30)
    
    # === USER METRICS ===
    total_users = await db.scalar(
        select(func.count(User.id)).where(User.deleted_at.is_(None))
    ) or 0
    
    # Paid users: users with at least one authorized payment
    paid_users = await db.scalar(
        select(func.count(func.distinct(Payment.user_id))).where(
            Payment.status == "authorized",
            Payment.user_id.isnot(None),
        )
    ) or 0
    
    # New users in last 30 days
    new_30d = await db.scalar(
        select(func.count(User.id)).where(
            User.created_at >= cutoff_30d,
            User.deleted_at.is_(None),
        )
    ) or 0
    
    # Active users (optimizations in last 7 days)
    active_7d = await db.scalar(
        select(func.count(func.distinct(Optimization.user_id))).where(
            Optimization.created_at >= cutoff_7d,
            Optimization.user_id.isnot(None),
        )
    ) or 0
    
    # Churn: users who had optimizations 60-30 days ago but none in last 30
    cutoff_60d = now - timedelta(days=60)
    churned = await db.scalar(
        select(func.count(func.distinct(Optimization.user_id))).where(
            Optimization.created_at >= cutoff_60d,
            Optimization.created_at < cutoff_30d,
            Optimization.user_id.isnot(None),
            ~Optimization.user_id.in_(
                select(Optimization.user_id).where(
                    Optimization.created_at >= cutoff_30d,
                    Optimization.user_id.isnot(None),
                )
            )
        )
    ) or 0
    
    active_60_30 = await db.scalar(
        select(func.count(func.distinct(Optimization.user_id))).where(
            Optimization.created_at >= cutoff_60d,
            Optimization.created_at < cutoff_30d,
            Optimization.user_id.isnot(None),
        )
    ) or 0
    
    churn_rate = (churned / active_60_30 * 100) if active_60_30 > 0 else 0.0
    
    # === OPTIMIZATION METRICS ===
    total_24h = await db.scalar(
        select(func.count(Optimization.id)).where(
            Optimization.created_at >= cutoff_24h
        )
    ) or 0
    
    errors_24h = await db.scalar(
        select(func.count(Optimization.id)).where(
            Optimization.created_at >= cutoff_24h,
            Optimization.status == "error",
        )
    ) or 0
    
    error_rate = (errors_24h / total_24h * 100) if total_24h > 0 else 0.0
    
    avg_duration = await db.scalar(
        select(func.avg(Optimization.llm_duration_ms)).where(
            Optimization.created_at >= cutoff_24h,
            Optimization.llm_duration_ms.isnot(None),
        )
    )
    
    # === LLM METRICS ===
    llm_cost_24h = await db.scalar(
        select(func.coalesce(func.sum(Optimization.llm_cost_usd), 0)).where(
            Optimization.created_at >= cutoff_24h,
            Optimization.llm_cost_usd.isnot(None),
        )
    ) or 0.0
    
    llm_count_24h = await db.scalar(
        select(func.count(Optimization.id)).where(
            Optimization.created_at >= cutoff_24h,
            Optimization.llm_cost_usd.isnot(None),
        )
    ) or 0
    
    cost_avg = (float(llm_cost_24h) / llm_count_24h) if llm_count_24h > 0 else 0.0
    
    tokens_in_24h = await db.scalar(
        select(func.coalesce(func.sum(Optimization.tokens_input), 0)).where(
            Optimization.created_at >= cutoff_24h
        )
    ) or 0
    
    tokens_out_24h = await db.scalar(
        select(func.coalesce(func.sum(Optimization.tokens_output), 0)).where(
            Optimization.created_at >= cutoff_24h
        )
    ) or 0
    
    # === PAYMENT METRICS ===
    revenue_30d = await db.scalar(
        select(func.coalesce(func.sum(Payment.amount), 0)).where(
            Payment.status == "authorized",
            Payment.created_at >= cutoff_30d,
        )
    ) or 0
    
    total_payments_30d = await db.scalar(
        select(func.count(Payment.id)).where(
            Payment.created_at >= cutoff_30d,
        )
    ) or 0
    
    approved_30d = await db.scalar(
        select(func.count(Payment.id)).where(
            Payment.status == "authorized",
            Payment.created_at >= cutoff_30d,
        )
    ) or 0
    
    rejected_30d = await db.scalar(
        select(func.count(Payment.id)).where(
            Payment.status.in_(["rejected", "failed", "cancelled"]),
            Payment.created_at >= cutoff_30d,
        )
    ) or 0
    
    pending_payments = await db.scalar(
        select(func.count(Payment.id)).where(
            Payment.status == "pending",
        )
    ) or 0
    
    approval_rate = (approved_30d / total_payments_30d * 100) if total_payments_30d > 0 else 0.0
    
    return OverviewResponse(
        users=UserMetrics(
            total=total_users,
            paid=paid_users,
            new_30d=new_30d,
            active_7d=active_7d,
            churn_30d=round(churn_rate, 1),
        ),
        optimizations=OptimizationMetrics(
            total_24h=total_24h,
            error_rate=round(error_rate, 1),
            avg_duration_ms=round(float(avg_duration), 0) if avg_duration else None,
        ),
        llm=LLMMetrics(
            cost_24h_usd=round(float(llm_cost_24h), 2),
            cost_avg_usd=round(cost_avg, 4),
            tokens_input_24h=tokens_in_24h,
            tokens_output_24h=tokens_out_24h,
        ),
        payments=PaymentMetrics(
            revenue_30d_clp=revenue_30d,
            approval_rate=round(approval_rate, 1),
            rejected_30d=rejected_30d,
            pending=pending_payments,
        ),
    )


@router.get("/metrics/funnel", response_model=FunnelResponse)
async def get_funnel(
    request: Request,
    admin: RequireAdminJwt,
    db: AsyncSession = Depends(get_db),
    days: int = Query(default=30, ge=1, le=365, description="Period in days"),
) -> FunnelResponse:
    """Get conversion funnel metrics.
    
    Tracks: registered -> optimized -> paid
    """
    cutoff = datetime.utcnow() - timedelta(days=days)
    
    # Users registered in period
    registered = await db.scalar(
        select(func.count(User.id)).where(
            User.created_at >= cutoff,
            User.deleted_at.is_(None),
        )
    ) or 0
    
    # Users who optimized (registered in period AND have optimizations)
    optimized = await db.scalar(
        select(func.count(func.distinct(Optimization.user_id))).where(
            Optimization.created_at >= cutoff,
            Optimization.user_id.isnot(None),
            Optimization.status == "completed",
        )
    ) or 0
    
    # Users who paid (registered in period AND have authorized payment)
    paid = await db.scalar(
        select(func.count(func.distinct(Payment.user_id))).where(
            Payment.created_at >= cutoff,
            Payment.user_id.isnot(None),
            Payment.status == "authorized",
        )
    ) or 0
    
    conv_reg_to_opt = (optimized / registered * 100) if registered > 0 else 0.0
    conv_opt_to_pay = (paid / optimized * 100) if optimized > 0 else 0.0
    
    return FunnelResponse(
        period_days=days,
        registered=registered,
        optimized=optimized,
        paid=paid,
        conversion_register_to_optimize=round(conv_reg_to_opt, 1),
        conversion_optimize_to_pay=round(conv_opt_to_pay, 1),
    )


@router.get("/users", response_model=UserListResponse)
async def get_users(
    request: Request,
    admin: RequireAdminJwt,
    db: AsyncSession = Depends(get_db),
    plan: str = Query(default="all", description="Filter: all, paid, free"),
    search: str = Query(default="", description="Search by email"),
    page: int = Query(default=1, ge=1, description="Page number"),
    limit: int = Query(default=20, ge=1, le=100, description="Items per page"),
) -> UserListResponse:
    """Get paginated user list with optimization and revenue stats."""
    
    # Base query with aggregations
    base_query = (
        select(
            User.id,
            User.email,
            User.name,
            User.created_at,
            User.trial_used_at,
            func.coalesce(func.count(func.distinct(Optimization.id)), 0).label("opt_count"),
            func.coalesce(
                func.sum(Payment.amount).filter(Payment.status == "authorized"),
                0
            ).label("revenue"),
        )
        .outerjoin(Optimization, User.id == Optimization.user_id)
        .outerjoin(Payment, User.id == Payment.user_id)
        .where(User.deleted_at.is_(None))
        .group_by(User.id)
    )
    
    # Apply filters
    if search:
        base_query = base_query.where(User.email.ilike(f"%{search}%"))
    
    if plan == "paid":
        base_query = base_query.having(
            func.sum(Payment.amount).filter(Payment.status == "authorized") > 0
        )
    elif plan == "free":
        base_query = base_query.having(
            func.coalesce(
                func.sum(Payment.amount).filter(Payment.status == "authorized"),
                0
            ) == 0
        )
    
    # Count total
    count_query = select(func.count()).select_from(base_query.subquery())
    total = await db.scalar(count_query) or 0
    
    # Paginate
    offset = (page - 1) * limit
    paginated = base_query.order_by(User.created_at.desc()).offset(offset).limit(limit)
    
    result = await db.execute(paginated)
    
    items = []
    for row in result:
        items.append(UserListItem(
            id=row.id,
            email=row.email,
            name=row.name,
            created_at=row.created_at,
            trial_used_at=row.trial_used_at,
            optimization_count=row.opt_count,
            total_revenue_clp=row.revenue or 0,
        ))
    
    total_pages = (total + limit - 1) // limit if total > 0 else 1
    
    return UserListResponse(
        data=items,
        meta=PaginatedMeta(
            page=page,
            limit=limit,
            total=total,
            total_pages=total_pages,
        ),
    )


@router.get("/optimizations", response_model=OptimizationListResponse)
async def get_optimizations(
    request: Request,
    admin: RequireAdminJwt,
    db: AsyncSession = Depends(get_db),
    status: str = Query(default="all", description="Filter: all, completed, pending, error"),
    page: int = Query(default=1, ge=1, description="Page number"),
    limit: int = Query(default=20, ge=1, le=100, description="Items per page"),
) -> OptimizationListResponse:
    """Get paginated optimization list with LLM data."""
    
    # Base query
    base_query = (
        select(
            Optimization.id,
            User.email.label("user_email"),
            Optimization.cargo,
            Optimization.empresa,
            Optimization.status,
            Optimization.score_before,
            Optimization.score_after,
            Optimization.tokens_input,
            Optimization.tokens_output,
            Optimization.llm_cost_usd,
            Optimization.llm_duration_ms,
            Optimization.llm_model,
            Optimization.created_at,
        )
        .outerjoin(User, Optimization.user_id == User.id)
    )
    
    # Apply status filter
    if status != "all":
        base_query = base_query.where(Optimization.status == status)
    
    # Count total
    count_subq = base_query.subquery()
    total = await db.scalar(select(func.count()).select_from(count_subq)) or 0
    
    # Paginate
    offset = (page - 1) * limit
    paginated = base_query.order_by(Optimization.created_at.desc()).offset(offset).limit(limit)
    
    result = await db.execute(paginated)
    
    items = []
    for row in result:
        items.append(OptimizationListItem(
            id=row.id,
            user_email=row.user_email,
            cargo=row.cargo,
            empresa=row.empresa,
            status=row.status,
            score_before=row.score_before,
            score_after=row.score_after,
            tokens_input=row.tokens_input,
            tokens_output=row.tokens_output,
            llm_cost_usd=float(row.llm_cost_usd) if row.llm_cost_usd else None,
            llm_duration_ms=row.llm_duration_ms,
            llm_model=row.llm_model,
            created_at=row.created_at,
        ))
    
    total_pages = (total + limit - 1) // limit if total > 0 else 1
    
    return OptimizationListResponse(
        data=items,
        meta=PaginatedMeta(
            page=page,
            limit=limit,
            total=total,
            total_pages=total_pages,
        ),
    )


@router.get("/payments", response_model=PaymentListResponse)
async def get_payments(
    request: Request,
    admin: RequireAdminJwt,
    db: AsyncSession = Depends(get_db),
    status: str = Query(default="all", description="Filter: all, authorized, pending, rejected"),
    page: int = Query(default=1, ge=1, description="Page number"),
    limit: int = Query(default=20, ge=1, le=100, description="Items per page"),
) -> PaymentListResponse:
    """Get paginated payment list."""
    
    # Base query
    base_query = (
        select(
            Payment.id,
            User.email.label("user_email"),
            Payment.optimization_id,
            Payment.amount,
            Payment.currency,
            Payment.status,
            Payment.webpay_order,
            Payment.created_at,
            Payment.confirmed_at,
        )
        .outerjoin(User, Payment.user_id == User.id)
    )
    
    # Apply status filter
    if status != "all":
        base_query = base_query.where(Payment.status == status)
    
    # Count total
    count_subq = base_query.subquery()
    total = await db.scalar(select(func.count()).select_from(count_subq)) or 0
    
    # Paginate
    offset = (page - 1) * limit
    paginated = base_query.order_by(Payment.created_at.desc()).offset(offset).limit(limit)
    
    result = await db.execute(paginated)
    
    items = []
    for row in result:
        items.append(PaymentListItem(
            id=row.id,
            user_email=row.user_email,
            optimization_id=row.optimization_id,
            amount=row.amount,
            currency=row.currency,
            status=row.status,
            webpay_order=row.webpay_order,
            created_at=row.created_at,
            confirmed_at=row.confirmed_at,
        ))
    
    total_pages = (total + limit - 1) // limit if total > 0 else 1
    
    return PaymentListResponse(
        data=items,
        meta=PaginatedMeta(
            page=page,
            limit=limit,
            total=total,
            total_pages=total_pages,
        ),
    )


@router.get("/metrics/latency-distribution", response_model=list[LatencyBucket])
async def get_latency_distribution(
    request: Request,
    admin: RequireAdminJwt,
    db: AsyncSession = Depends(get_db),
) -> list[LatencyBucket]:
    """Get latency histogram for last 24 hours.
    
    Buckets: <2s, 2-4s, 4-6s, 6-8s, 8-10s, 10-12s, >12s
    """
    cutoff = datetime.utcnow() - timedelta(hours=24)
    
    # Use CASE WHEN for bucketing
    result = await db.execute(
        select(
            case(
                (Optimization.llm_duration_ms < 2000, "<2s"),
                (Optimization.llm_duration_ms < 4000, "2-4s"),
                (Optimization.llm_duration_ms < 6000, "4-6s"),
                (Optimization.llm_duration_ms < 8000, "6-8s"),
                (Optimization.llm_duration_ms < 10000, "8-10s"),
                (Optimization.llm_duration_ms < 12000, "10-12s"),
                else_=">12s"
            ).label("bucket"),
            func.count(Optimization.id).label("count"),
        )
        .where(
            Optimization.created_at >= cutoff,
            Optimization.llm_duration_ms.isnot(None),
        )
        .group_by(text("bucket"))
    )
    
    # Build ordered response
    bucket_order = ["<2s", "2-4s", "4-6s", "6-8s", "8-10s", "10-12s", ">12s"]
    counts = {row.bucket: row.count for row in result}
    
    return [
        LatencyBucket(bucket=b, count=counts.get(b, 0))
        for b in bucket_order
    ]


@router.get("/metrics/tokens-24h", response_model=list[TokensHourly])
async def get_tokens_24h(
    request: Request,
    admin: RequireAdminJwt,
    db: AsyncSession = Depends(get_db),
) -> list[TokensHourly]:
    """Get hourly token usage for last 24 hours."""
    cutoff = datetime.utcnow() - timedelta(hours=24)
    
    result = await db.execute(
        select(
            func.date_trunc("hour", Optimization.created_at).label("hour"),
            func.coalesce(func.sum(Optimization.tokens_input), 0).label("tokens_in"),
            func.coalesce(func.sum(Optimization.tokens_output), 0).label("tokens_out"),
        )
        .where(Optimization.created_at >= cutoff)
        .group_by(text("hour"))
        .order_by(text("hour"))
    )
    
    items = []
    for row in result:
        items.append(TokensHourly(
            hour=row.hour.strftime("%Y-%m-%d %H:00"),
            tokens_input=row.tokens_in or 0,
            tokens_output=row.tokens_out or 0,
        ))
    
    return items


@router.get("/metrics/revenue-daily", response_model=list[RevenueDailyItem])
async def get_revenue_daily(
    request: Request,
    admin: RequireAdminJwt,
    db: AsyncSession = Depends(get_db),
    days: int = Query(default=30, ge=1, le=365, description="Period in days"),
) -> list[RevenueDailyItem]:
    """Get daily revenue for the specified period."""
    cutoff = datetime.utcnow() - timedelta(days=days)
    
    result = await db.execute(
        select(
            func.date_trunc("day", Payment.created_at).label("day"),
            func.coalesce(func.sum(Payment.amount), 0).label("revenue"),
            func.count(Payment.id).label("tx_count"),
        )
        .where(
            Payment.created_at >= cutoff,
            Payment.status == "authorized",
        )
        .group_by(text("day"))
        .order_by(text("day"))
    )
    
    items = []
    for row in result:
        items.append(RevenueDailyItem(
            date=row.day.strftime("%Y-%m-%d"),
            revenue_clp=row.revenue or 0,
            transaction_count=row.tx_count,
        ))
    
    return items


# =============================================================================
# LOGS ENDPOINTS
# =============================================================================


@router.get("/logs", response_model=LogListResponse)
async def get_logs(
    request: Request,
    admin: RequireAdminJwt,
    db: AsyncSession = Depends(get_db),
    level: str = Query(default="all", description="Filter: all, ERROR, WARN, INFO, DEBUG"),
    source: str = Query(default="all", description="Filter by source"),
    search: str = Query(default="", description="Search in message"),
    page: int = Query(default=1, ge=1, description="Page number"),
    limit: int = Query(default=50, ge=1, le=100, description="Items per page"),
) -> LogListResponse:
    """Get paginated application logs.
    
    Supports filtering by level, source, and text search.
    """
    # Base query
    base_query = select(AppLog)
    
    # Apply filters
    if level != "all":
        base_query = base_query.where(AppLog.level == level.upper())
    
    if source != "all":
        base_query = base_query.where(AppLog.source == source)
    
    if search:
        base_query = base_query.where(AppLog.message.ilike(f"%{search}%"))
    
    # Count total
    count_query = select(func.count()).select_from(base_query.subquery())
    total = await db.scalar(count_query) or 0
    
    # Paginate
    offset = (page - 1) * limit
    paginated = base_query.order_by(AppLog.timestamp.desc()).offset(offset).limit(limit)
    
    result = await db.execute(paginated)
    
    items = []
    for row in result.scalars():
        items.append(LogItem(
            id=row.id,
            timestamp=row.timestamp,
            level=row.level,
            source=row.source,
            message=row.message,
            user_id=row.user_id,
            optimization_id=row.optimization_id,
            metadata=row.extra_data,
            request_path=row.request_path,
            request_method=row.request_method,
            response_status=row.response_status,
        ))
    
    total_pages = (total + limit - 1) // limit if total > 0 else 1
    
    return LogListResponse(
        logs=items,
        total=total,
        page=page,
        pages=total_pages,
    )


@router.get("/logs/stats", response_model=LogStatsResponse)
async def get_log_stats(
    request: Request,
    admin: RequireAdminJwt,
    db: AsyncSession = Depends(get_db),
) -> LogStatsResponse:
    """Get log statistics for dashboard cards.
    
    Returns:
    - total_24h: Total logs in last 24 hours
    - errors_24h: Error count in last 24 hours
    - errors_delta: % change vs previous 24h period
    - warnings_24h: Warning count in last 24 hours
    - uptime_30d: Estimated uptime based on error-free hours
    """
    now = datetime.utcnow()
    cutoff_24h = now - timedelta(hours=24)
    cutoff_48h = now - timedelta(hours=48)
    cutoff_30d = now - timedelta(days=30)
    
    # Total logs in 24h
    total_24h = await db.scalar(
        select(func.count(AppLog.id)).where(
            AppLog.timestamp >= cutoff_24h
        )
    ) or 0
    
    # Errors in last 24h
    errors_24h = await db.scalar(
        select(func.count(AppLog.id)).where(
            AppLog.timestamp >= cutoff_24h,
            AppLog.level == "ERROR",
        )
    ) or 0
    
    # Errors in previous 24h (for delta calculation)
    errors_prev_24h = await db.scalar(
        select(func.count(AppLog.id)).where(
            AppLog.timestamp >= cutoff_48h,
            AppLog.timestamp < cutoff_24h,
            AppLog.level == "ERROR",
        )
    ) or 0
    
    # Calculate delta percentage
    if errors_prev_24h > 0:
        errors_delta = ((errors_24h - errors_prev_24h) / errors_prev_24h) * 100
    elif errors_24h > 0:
        errors_delta = 100.0  # All new errors
    else:
        errors_delta = 0.0
    
    # Warnings in 24h
    warnings_24h = await db.scalar(
        select(func.count(AppLog.id)).where(
            AppLog.timestamp >= cutoff_24h,
            AppLog.level == "WARN",
        )
    ) or 0
    
    # Uptime estimation: hours without errors in last 30 days
    # Count distinct hours that had errors
    error_hours_30d = await db.scalar(
        select(func.count(func.distinct(
            func.date_trunc("hour", AppLog.timestamp)
        ))).where(
            AppLog.timestamp >= cutoff_30d,
            AppLog.level == "ERROR",
        )
    ) or 0
    
    total_hours_30d = 30 * 24  # 720 hours
    uptime_30d = ((total_hours_30d - error_hours_30d) / total_hours_30d) * 100
    
    return LogStatsResponse(
        total_24h=total_24h,
        errors_24h=errors_24h,
        errors_delta=round(errors_delta, 1),
        warnings_24h=warnings_24h,
        uptime_30d=round(uptime_30d, 2),
    )


@router.get("/logs/volume", response_model=LogVolumeResponse)
async def get_log_volume(
    request: Request,
    admin: RequireAdminJwt,
    db: AsyncSession = Depends(get_db),
    hours: int = Query(default=6, ge=1, le=24, description="Hours to look back"),
) -> LogVolumeResponse:
    """Get hourly log volume breakdown for chart.
    
    Returns counts grouped by response status categories:
    - 2xx: Success responses
    - 4xx: Client errors
    - 5xx: Server errors
    """
    cutoff = datetime.utcnow() - timedelta(hours=hours)
    
    # Query with response status bucketing
    result = await db.execute(
        select(
            func.date_trunc("hour", AppLog.timestamp).label("hour"),
            func.count(AppLog.id).filter(
                or_(
                    AppLog.response_status.is_(None),
                    AppLog.response_status.between(200, 299),
                )
            ).label("count_2xx"),
            func.count(AppLog.id).filter(
                AppLog.response_status.between(400, 499)
            ).label("count_4xx"),
            func.count(AppLog.id).filter(
                AppLog.response_status.between(500, 599)
            ).label("count_5xx"),
        )
        .where(AppLog.timestamp >= cutoff)
        .group_by(text("hour"))
        .order_by(text("hour"))
    )
    
    items = []
    for row in result:
        items.append(LogVolumeItem(
            hour=row.hour.strftime("%H:%M"),
            count_2xx=row.count_2xx or 0,
            count_4xx=row.count_4xx or 0,
            count_5xx=row.count_5xx or 0,
        ))
    
    return LogVolumeResponse(hourly=items)


# =============================================================================
# COHORT ANALYTICS SCHEMAS
# =============================================================================


class CohortRetentionItem(BaseModel):
    """Weekly retention cohort data."""
    cohort: str  # e.g. "Sem 18 / Abr"
    n: int  # cohort size
    w0: float  # week 0 retention (always 100)
    w1: float | None
    w2: float | None
    w3: float | None
    w4: float | None
    w5: float | None


class CohortRetentionResponse(BaseModel):
    """Retention heatmap response."""
    cohorts: list[CohortRetentionItem]


class CohortConversionItem(BaseModel):
    """Weekly conversion cohort data."""
    cohort: str
    n: int
    w0: float
    w1: float | None
    w2: float | None
    w3: float | None
    w4: float | None
    w5: float | None


class CohortConversionResponse(BaseModel):
    """Conversion cohort response."""
    cohorts: list[CohortConversionItem]


class CohortRevenueItem(BaseModel):
    """Weekly cumulative revenue cohort data."""
    cohort: str
    n: int
    w0: int  # cumulative revenue CLP
    w1: int | None
    w2: int | None
    w3: int | None
    w4: int | None
    w5: int | None


class CohortRevenueResponse(BaseModel):
    """Revenue cohort response."""
    cohorts: list[CohortRevenueItem]


class LTVByPlanItem(BaseModel):
    """LTV breakdown by plan type."""
    plan: str
    ltv_clp: int
    detail: str


class LTVResponse(BaseModel):
    """LTV by plan response."""
    by_plan: list[LTVByPlanItem]


class CohortKPIsResponse(BaseModel):
    """Cohort KPIs summary."""
    retention_week1: float
    retention_week1_delta: float
    retention_month1: float
    retention_month1_delta: float
    ltv_avg_clp: int
    payback_months: float


class RevenueCurvePoint(BaseModel):
    """Revenue curve data point."""
    day: int
    revenue_clp: int


class RevenueCurveResponse(BaseModel):
    """Revenue curve response."""
    curve: list[RevenueCurvePoint]
    weighted_avg_clp: int


# =============================================================================
# COHORT ANALYTICS HELPERS
# =============================================================================


# Plan mapping by amount
PLAN_BY_AMOUNT = {
    2990: "por_uso",
    9990: "mensual",
    39990: "semestral",
}


def get_plan_from_amount(amount: int) -> str:
    """Determine plan type from payment amount."""
    return PLAN_BY_AMOUNT.get(amount, "otro")


def get_week_label(dt: datetime) -> str:
    """Format datetime as 'Sem {week} / {month}'."""
    week_num = dt.isocalendar()[1]
    months = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", 
              "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"]
    month_abbr = months[dt.month - 1]
    return f"Sem {week_num} / {month_abbr}"


def get_week_start(dt: datetime) -> datetime:
    """Get the Monday of the week for a given datetime."""
    return dt - timedelta(days=dt.weekday())


# =============================================================================
# COHORT ANALYTICS ENDPOINTS
# =============================================================================


@router.get("/cohorts/retention", response_model=CohortRetentionResponse)
async def get_cohort_retention(
    request: Request,
    admin: RequireAdminJwt,
    db: AsyncSession = Depends(get_db),
    weeks: int = Query(default=8, ge=4, le=16, description="Number of cohort weeks"),
) -> CohortRetentionResponse:
    """Get weekly retention heatmap data.
    
    Groups users by registration week, tracks activity (optimizations)
    in subsequent weeks. Returns percentage retained per week.
    """
    now = datetime.utcnow()
    cutoff = now - timedelta(weeks=weeks + 6)  # Extra weeks for full retention tracking
    
    # Get users with their registration week
    users_result = await db.execute(
        select(
            User.id,
            User.created_at,
        )
        .where(
            User.created_at >= cutoff,
            User.deleted_at.is_(None),
        )
    )
    users = list(users_result)
    
    if not users:
        return CohortRetentionResponse(cohorts=[])
    
    # Get all optimizations for these users
    user_ids = [u.id for u in users]
    opts_result = await db.execute(
        select(
            Optimization.user_id,
            Optimization.created_at,
        )
        .where(
            Optimization.user_id.in_(user_ids),
            Optimization.created_at >= cutoff,
        )
    )
    optimizations = list(opts_result)
    
    # Build optimization lookup: user_id -> set of week starts
    user_activity_weeks: dict[str, set[datetime]] = {}
    for opt in optimizations:
        week_start = get_week_start(opt.created_at).replace(
            hour=0, minute=0, second=0, microsecond=0
        )
        if opt.user_id not in user_activity_weeks:
            user_activity_weeks[opt.user_id] = set()
        user_activity_weeks[opt.user_id].add(week_start)
    
    # Group users by registration week
    cohorts_data: dict[datetime, list[str]] = {}
    for user in users:
        week_start = get_week_start(user.created_at).replace(
            hour=0, minute=0, second=0, microsecond=0
        )
        if week_start not in cohorts_data:
            cohorts_data[week_start] = []
        cohorts_data[week_start].append(user.id)
    
    # Calculate retention for each cohort
    cohorts = []
    sorted_weeks = sorted(cohorts_data.keys(), reverse=True)[:weeks]
    
    for cohort_week in sorted(sorted_weeks):  # Oldest first
        user_ids_in_cohort = cohorts_data[cohort_week]
        n = len(user_ids_in_cohort)
        
        if n == 0:
            continue
        
        retention_rates = []
        for week_offset in range(6):  # w0 to w5
            target_week = cohort_week + timedelta(weeks=week_offset)
            
            # Check if this week is in the future
            if target_week > get_week_start(now):
                retention_rates.append(None)
                continue
            
            # Count users active in this week
            active_count = sum(
                1 for uid in user_ids_in_cohort
                if uid in user_activity_weeks and target_week in user_activity_weeks[uid]
            )
            
            retention_pct = round(active_count / n * 100, 1)
            retention_rates.append(retention_pct)
        
        cohorts.append(CohortRetentionItem(
            cohort=get_week_label(cohort_week),
            n=n,
            w0=retention_rates[0] if retention_rates[0] is not None else 100.0,
            w1=retention_rates[1],
            w2=retention_rates[2],
            w3=retention_rates[3],
            w4=retention_rates[4],
            w5=retention_rates[5],
        ))
    
    return CohortRetentionResponse(cohorts=cohorts)


@router.get("/cohorts/conversion", response_model=CohortConversionResponse)
async def get_cohort_conversion(
    request: Request,
    admin: RequireAdminJwt,
    db: AsyncSession = Depends(get_db),
    weeks: int = Query(default=8, ge=4, le=16, description="Number of cohort weeks"),
) -> CohortConversionResponse:
    """Get weekly conversion cohort data.
    
    Groups users by registration week, tracks cumulative % who converted
    to paid by each subsequent week.
    """
    now = datetime.utcnow()
    cutoff = now - timedelta(weeks=weeks + 6)
    
    # Get users with their registration week
    users_result = await db.execute(
        select(
            User.id,
            User.created_at,
        )
        .where(
            User.created_at >= cutoff,
            User.deleted_at.is_(None),
        )
    )
    users = list(users_result)
    
    if not users:
        return CohortConversionResponse(cohorts=[])
    
    # Get all authorized payments for these users
    user_ids = [u.id for u in users]
    payments_result = await db.execute(
        select(
            Payment.user_id,
            Payment.confirmed_at,
        )
        .where(
            Payment.user_id.in_(user_ids),
            Payment.status == "authorized",
            Payment.confirmed_at.isnot(None),
        )
    )
    payments = list(payments_result)
    
    # Build first payment lookup: user_id -> first payment date
    user_first_payment: dict[str, datetime] = {}
    for p in payments:
        if p.user_id not in user_first_payment or p.confirmed_at < user_first_payment[p.user_id]:
            user_first_payment[p.user_id] = p.confirmed_at
    
    # Group users by registration week
    cohorts_data: dict[datetime, list[tuple[str, datetime]]] = {}
    for user in users:
        week_start = get_week_start(user.created_at).replace(
            hour=0, minute=0, second=0, microsecond=0
        )
        if week_start not in cohorts_data:
            cohorts_data[week_start] = []
        cohorts_data[week_start].append((user.id, user.created_at))
    
    # Calculate conversion for each cohort
    cohorts = []
    sorted_weeks = sorted(cohorts_data.keys(), reverse=True)[:weeks]
    
    for cohort_week in sorted(sorted_weeks):
        users_in_cohort = cohorts_data[cohort_week]
        n = len(users_in_cohort)
        
        if n == 0:
            continue
        
        conversion_rates = []
        for week_offset in range(6):
            target_week_end = cohort_week + timedelta(weeks=week_offset + 1)
            
            if target_week_end > now:
                conversion_rates.append(None)
                continue
            
            # Count users who converted by end of this week
            converted_count = sum(
                1 for uid, reg_date in users_in_cohort
                if uid in user_first_payment and user_first_payment[uid] < target_week_end
            )
            
            conversion_pct = round(converted_count / n * 100, 1)
            conversion_rates.append(conversion_pct)
        
        cohorts.append(CohortConversionItem(
            cohort=get_week_label(cohort_week),
            n=n,
            w0=conversion_rates[0] if conversion_rates[0] is not None else 0.0,
            w1=conversion_rates[1],
            w2=conversion_rates[2],
            w3=conversion_rates[3],
            w4=conversion_rates[4],
            w5=conversion_rates[5],
        ))
    
    return CohortConversionResponse(cohorts=cohorts)


@router.get("/cohorts/revenue", response_model=CohortRevenueResponse)
async def get_cohort_revenue(
    request: Request,
    admin: RequireAdminJwt,
    db: AsyncSession = Depends(get_db),
    weeks: int = Query(default=8, ge=4, le=16, description="Number of cohort weeks"),
) -> CohortRevenueResponse:
    """Get weekly cumulative revenue by cohort.
    
    Groups users by registration week, tracks cumulative revenue
    generated by each cohort in subsequent weeks.
    """
    now = datetime.utcnow()
    cutoff = now - timedelta(weeks=weeks + 6)
    
    # Get users with their registration week
    users_result = await db.execute(
        select(
            User.id,
            User.created_at,
        )
        .where(
            User.created_at >= cutoff,
            User.deleted_at.is_(None),
        )
    )
    users = list(users_result)
    
    if not users:
        return CohortRevenueResponse(cohorts=[])
    
    # Get all authorized payments for these users
    user_ids = [u.id for u in users]
    payments_result = await db.execute(
        select(
            Payment.user_id,
            Payment.amount,
            Payment.confirmed_at,
        )
        .where(
            Payment.user_id.in_(user_ids),
            Payment.status == "authorized",
            Payment.confirmed_at.isnot(None),
        )
    )
    payments = list(payments_result)
    
    # Build payments lookup: user_id -> list of (amount, date)
    user_payments: dict[str, list[tuple[int, datetime]]] = {}
    for p in payments:
        if p.user_id not in user_payments:
            user_payments[p.user_id] = []
        user_payments[p.user_id].append((p.amount, p.confirmed_at))
    
    # Group users by registration week
    cohorts_data: dict[datetime, list[str]] = {}
    for user in users:
        week_start = get_week_start(user.created_at).replace(
            hour=0, minute=0, second=0, microsecond=0
        )
        if week_start not in cohorts_data:
            cohorts_data[week_start] = []
        cohorts_data[week_start].append(user.id)
    
    # Calculate cumulative revenue for each cohort
    cohorts = []
    sorted_weeks = sorted(cohorts_data.keys(), reverse=True)[:weeks]
    
    for cohort_week in sorted(sorted_weeks):
        user_ids_in_cohort = cohorts_data[cohort_week]
        n = len(user_ids_in_cohort)
        
        if n == 0:
            continue
        
        revenue_values = []
        for week_offset in range(6):
            target_week_end = cohort_week + timedelta(weeks=week_offset + 1)
            
            if target_week_end > now:
                revenue_values.append(None)
                continue
            
            # Sum revenue from cohort users up to this week
            cumulative_revenue = 0
            for uid in user_ids_in_cohort:
                if uid in user_payments:
                    for amount, payment_date in user_payments[uid]:
                        if payment_date < target_week_end:
                            cumulative_revenue += amount
            
            revenue_values.append(cumulative_revenue)
        
        cohorts.append(CohortRevenueItem(
            cohort=get_week_label(cohort_week),
            n=n,
            w0=revenue_values[0] if revenue_values[0] is not None else 0,
            w1=revenue_values[1],
            w2=revenue_values[2],
            w3=revenue_values[3],
            w4=revenue_values[4],
            w5=revenue_values[5],
        ))
    
    return CohortRevenueResponse(cohorts=cohorts)


@router.get("/cohorts/ltv", response_model=LTVResponse)
async def get_cohort_ltv(
    request: Request,
    admin: RequireAdminJwt,
    db: AsyncSession = Depends(get_db),
) -> LTVResponse:
    """Get LTV breakdown by plan type.
    
    Calculates average lifetime value for each plan:
    - por_uso (2990): avg purchases per user
    - mensual (9990): avg months retained
    - semestral (39990): avg renewals
    """
    # Get all authorized payments
    payments_result = await db.execute(
        select(
            Payment.user_id,
            Payment.amount,
            Payment.confirmed_at,
        )
        .where(
            Payment.status == "authorized",
            Payment.user_id.isnot(None),
        )
        .order_by(Payment.user_id, Payment.confirmed_at)
    )
    payments = list(payments_result)
    
    if not payments:
        return LTVResponse(by_plan=[
            LTVByPlanItem(plan="por_uso", ltv_clp=0, detail="Sin datos"),
            LTVByPlanItem(plan="mensual", ltv_clp=0, detail="Sin datos"),
            LTVByPlanItem(plan="semestral", ltv_clp=0, detail="Sin datos"),
        ])
    
    # Group payments by plan type and user
    plan_users: dict[str, dict[str, list[int]]] = {
        "por_uso": {},
        "mensual": {},
        "semestral": {},
    }
    
    for p in payments:
        plan = get_plan_from_amount(p.amount)
        if plan not in plan_users:
            continue
        if p.user_id not in plan_users[plan]:
            plan_users[plan][p.user_id] = []
        plan_users[plan][p.user_id].append(p.amount)
    
    ltv_items = []
    
    # Por uso: avg number of purchases * 2990
    por_uso_users = plan_users["por_uso"]
    if por_uso_users:
        total_purchases = sum(len(purchases) for purchases in por_uso_users.values())
        avg_purchases = total_purchases / len(por_uso_users)
        ltv_clp = int(avg_purchases * 2990)
        ltv_items.append(LTVByPlanItem(
            plan="por_uso",
            ltv_clp=ltv_clp,
            detail=f"x{avg_purchases:.1f} compras promedio",
        ))
    else:
        ltv_items.append(LTVByPlanItem(plan="por_uso", ltv_clp=0, detail="Sin datos"))
    
    # Mensual: avg months retained * 9990
    mensual_users = plan_users["mensual"]
    if mensual_users:
        total_months = sum(len(purchases) for purchases in mensual_users.values())
        avg_months = total_months / len(mensual_users)
        ltv_clp = int(avg_months * 9990)
        ltv_items.append(LTVByPlanItem(
            plan="mensual",
            ltv_clp=ltv_clp,
            detail=f"{avg_months:.1f} meses promedio",
        ))
    else:
        ltv_items.append(LTVByPlanItem(plan="mensual", ltv_clp=0, detail="Sin datos"))
    
    # Semestral: avg renewals * 39990
    semestral_users = plan_users["semestral"]
    if semestral_users:
        total_renewals = sum(len(purchases) for purchases in semestral_users.values())
        avg_renewals = total_renewals / len(semestral_users)
        ltv_clp = int(avg_renewals * 39990)
        ltv_items.append(LTVByPlanItem(
            plan="semestral",
            ltv_clp=ltv_clp,
            detail=f"{avg_renewals:.2f} renovaciones",
        ))
    else:
        ltv_items.append(LTVByPlanItem(plan="semestral", ltv_clp=0, detail="Sin datos"))
    
    return LTVResponse(by_plan=ltv_items)


@router.get("/cohorts/kpis", response_model=CohortKPIsResponse)
async def get_cohort_kpis(
    request: Request,
    admin: RequireAdminJwt,
    db: AsyncSession = Depends(get_db),
) -> CohortKPIsResponse:
    """Get cohort KPIs summary.
    
    Returns key retention and LTV metrics with period-over-period deltas.
    """
    now = datetime.utcnow()
    
    # --- Week 1 retention (current vs previous period) ---
    # Users who registered 2-3 weeks ago, check if active in week 2
    w1_cohort_start = now - timedelta(weeks=3)
    w1_cohort_end = now - timedelta(weeks=2)
    
    # Get users in this cohort
    w1_users_result = await db.execute(
        select(User.id)
        .where(
            User.created_at >= w1_cohort_start,
            User.created_at < w1_cohort_end,
            User.deleted_at.is_(None),
        )
    )
    w1_user_ids = [r.id for r in w1_users_result]
    
    if w1_user_ids:
        # Check activity in their second week
        w1_activity_start = w1_cohort_end
        w1_activity_end = now - timedelta(weeks=1)
        
        w1_active = await db.scalar(
            select(func.count(func.distinct(Optimization.user_id)))
            .where(
                Optimization.user_id.in_(w1_user_ids),
                Optimization.created_at >= w1_activity_start,
                Optimization.created_at < w1_activity_end,
            )
        ) or 0
        
        retention_week1 = round(w1_active / len(w1_user_ids) * 100, 1)
    else:
        retention_week1 = 0.0
    
    # Previous period for delta
    prev_w1_cohort_start = now - timedelta(weeks=4)
    prev_w1_cohort_end = now - timedelta(weeks=3)
    
    prev_w1_users_result = await db.execute(
        select(User.id)
        .where(
            User.created_at >= prev_w1_cohort_start,
            User.created_at < prev_w1_cohort_end,
            User.deleted_at.is_(None),
        )
    )
    prev_w1_user_ids = [r.id for r in prev_w1_users_result]
    
    if prev_w1_user_ids:
        prev_w1_active = await db.scalar(
            select(func.count(func.distinct(Optimization.user_id)))
            .where(
                Optimization.user_id.in_(prev_w1_user_ids),
                Optimization.created_at >= prev_w1_cohort_end,
                Optimization.created_at < w1_cohort_start,
            )
        ) or 0
        prev_retention_week1 = round(prev_w1_active / len(prev_w1_user_ids) * 100, 1)
    else:
        prev_retention_week1 = 0.0
    
    retention_week1_delta = round(retention_week1 - prev_retention_week1, 1)
    
    # --- Month 1 retention ---
    m1_cohort_start = now - timedelta(days=60)
    m1_cohort_end = now - timedelta(days=30)
    
    m1_users_result = await db.execute(
        select(User.id)
        .where(
            User.created_at >= m1_cohort_start,
            User.created_at < m1_cohort_end,
            User.deleted_at.is_(None),
        )
    )
    m1_user_ids = [r.id for r in m1_users_result]
    
    if m1_user_ids:
        m1_active = await db.scalar(
            select(func.count(func.distinct(Optimization.user_id)))
            .where(
                Optimization.user_id.in_(m1_user_ids),
                Optimization.created_at >= m1_cohort_end,
            )
        ) or 0
        retention_month1 = round(m1_active / len(m1_user_ids) * 100, 1)
    else:
        retention_month1 = 0.0
    
    # Previous month for delta
    prev_m1_cohort_start = now - timedelta(days=90)
    prev_m1_cohort_end = now - timedelta(days=60)
    
    prev_m1_users_result = await db.execute(
        select(User.id)
        .where(
            User.created_at >= prev_m1_cohort_start,
            User.created_at < prev_m1_cohort_end,
            User.deleted_at.is_(None),
        )
    )
    prev_m1_user_ids = [r.id for r in prev_m1_users_result]
    
    if prev_m1_user_ids:
        prev_m1_active = await db.scalar(
            select(func.count(func.distinct(Optimization.user_id)))
            .where(
                Optimization.user_id.in_(prev_m1_user_ids),
                Optimization.created_at >= prev_m1_cohort_end,
                Optimization.created_at < m1_cohort_start,
            )
        ) or 0
        prev_retention_month1 = round(prev_m1_active / len(prev_m1_user_ids) * 100, 1)
    else:
        prev_retention_month1 = 0.0
    
    retention_month1_delta = round(retention_month1 - prev_retention_month1, 1)
    
    # --- Average LTV ---
    ltv_result = await db.execute(
        select(
            Payment.user_id,
            func.sum(Payment.amount).label("total"),
        )
        .where(Payment.status == "authorized")
        .group_by(Payment.user_id)
    )
    ltv_data = list(ltv_result)
    
    if ltv_data:
        ltv_avg_clp = int(sum(r.total for r in ltv_data) / len(ltv_data))
    else:
        ltv_avg_clp = 0
    
    # --- Payback months (CAC / monthly revenue) ---
    # Simplified: assume CAC ~= first month ad spend / new users
    # For now, estimate based on revenue per user per month
    month_revenue = await db.scalar(
        select(func.coalesce(func.sum(Payment.amount), 0))
        .where(
            Payment.status == "authorized",
            Payment.confirmed_at >= now - timedelta(days=30),
        )
    ) or 0
    
    paying_users_month = await db.scalar(
        select(func.count(func.distinct(Payment.user_id)))
        .where(
            Payment.status == "authorized",
            Payment.confirmed_at >= now - timedelta(days=30),
        )
    ) or 0
    
    if paying_users_month > 0 and month_revenue > 0:
        monthly_arpu = month_revenue / paying_users_month
        # Assume CAC = 1.5x monthly ARPU (typical for this market)
        estimated_cac = monthly_arpu * 1.5
        payback_months = round(estimated_cac / monthly_arpu, 1) if monthly_arpu > 0 else 0.0
    else:
        payback_months = 0.0
    
    return CohortKPIsResponse(
        retention_week1=retention_week1,
        retention_week1_delta=retention_week1_delta,
        retention_month1=retention_month1,
        retention_month1_delta=retention_month1_delta,
        ltv_avg_clp=ltv_avg_clp,
        payback_months=payback_months,
    )


@router.get("/cohorts/revenue-curve", response_model=RevenueCurveResponse)
async def get_revenue_curve(
    request: Request,
    admin: RequireAdminJwt,
    db: AsyncSession = Depends(get_db),
    days: int = Query(default=90, ge=7, le=365, description="Days to track"),
) -> RevenueCurveResponse:
    """Get revenue curve for first N days after registration.
    
    Shows how revenue accumulates over time from registration date.
    """
    now = datetime.utcnow()
    # Need users registered at least `days` ago for full curve
    cutoff = now - timedelta(days=days * 2)  # Extra buffer for mature cohorts
    
    # Get users and their registration dates
    users_result = await db.execute(
        select(User.id, User.created_at)
        .where(
            User.created_at >= cutoff,
            User.created_at <= now - timedelta(days=days),  # At least `days` old
            User.deleted_at.is_(None),
        )
    )
    users = list(users_result)
    
    if not users:
        return RevenueCurveResponse(
            curve=[RevenueCurvePoint(day=0, revenue_clp=0)],
            weighted_avg_clp=0,
        )
    
    user_ids = [u.id for u in users]
    user_reg_dates = {u.id: u.created_at for u in users}
    
    # Get all payments for these users
    payments_result = await db.execute(
        select(
            Payment.user_id,
            Payment.amount,
            Payment.confirmed_at,
        )
        .where(
            Payment.user_id.in_(user_ids),
            Payment.status == "authorized",
            Payment.confirmed_at.isnot(None),
        )
    )
    payments = list(payments_result)
    
    # Build curve points at key intervals
    curve_days = [0, 7, 14, 30, 60, 90]
    if days > 90:
        curve_days.extend([d for d in [120, 180, 270, 365] if d <= days])
    
    curve_points = []
    total_revenue = 0
    
    for target_day in curve_days:
        if target_day > days:
            break
        
        cumulative = 0
        for p in payments:
            reg_date = user_reg_dates.get(p.user_id)
            if reg_date and p.confirmed_at:
                days_since_reg = (p.confirmed_at - reg_date).days
                if days_since_reg <= target_day:
                    cumulative += p.amount
        
        curve_points.append(RevenueCurvePoint(day=target_day, revenue_clp=cumulative))
        total_revenue = max(total_revenue, cumulative)
    
    # Weighted average = total revenue / number of users
    weighted_avg = int(total_revenue / len(users)) if users else 0
    
    return RevenueCurveResponse(
        curve=curve_points,
        weighted_avg_clp=weighted_avg,
    )
