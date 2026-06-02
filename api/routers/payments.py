"""Payment management endpoints."""

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from db import get_db, Payment, Optimization
from middleware.auth import RequiredUser, OptionalUser

router = APIRouter(prefix="/payments", tags=["payments"])


# =============================================================================
# SCHEMAS
# =============================================================================


class PaymentResponse(BaseModel):
    """Payment response schema."""
    id: str
    optimization_id: str | None
    user_id: str | None
    amount: int
    currency: str
    status: str
    webpay_token: str | None
    webpay_order: str | None
    created_at: datetime
    confirmed_at: datetime | None
    
    model_config = {"from_attributes": True}


class CreatePaymentRequest(BaseModel):
    """Request to create a payment."""
    optimization_id: str
    user_id: str | None = None
    amount: int = 2990
    idempotency_key: str


class UpdatePaymentRequest(BaseModel):
    """Request to update payment status."""
    status: str
    webpay_token: str | None = None
    webpay_order: str | None = None


class PaymentStatusResponse(BaseModel):
    """Payment status check response."""
    has_valid_payment: bool
    payment_id: str | None = None
    status: str | None = None


# =============================================================================
# ENDPOINTS
# =============================================================================


@router.post("", response_model=PaymentResponse, status_code=status.HTTP_201_CREATED)
async def create_payment(
    request: CreatePaymentRequest,
    db: AsyncSession = Depends(get_db),
) -> PaymentResponse:
    """Create a new payment record."""
    # Check idempotency - return existing payment if key matches
    result = await db.execute(
        select(Payment).where(Payment.idempotency_key == request.idempotency_key)
    )
    existing = result.scalar_one_or_none()
    
    if existing:
        return _to_response(existing)
    
    # Verify optimization exists
    result = await db.execute(
        select(Optimization).where(Optimization.id == request.optimization_id)
    )
    optimization = result.scalar_one_or_none()
    
    if not optimization:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Optimización no encontrada",
        )
    
    payment = Payment(
        optimization_id=request.optimization_id,
        user_id=request.user_id,
        amount=request.amount,
        idempotency_key=request.idempotency_key,
    )
    
    db.add(payment)
    await db.flush()
    
    return _to_response(payment)


@router.get("/{payment_id}", response_model=PaymentResponse)
async def get_payment(
    payment_id: str,
    db: AsyncSession = Depends(get_db),
) -> PaymentResponse:
    """Get a payment by ID."""
    result = await db.execute(
        select(Payment).where(Payment.id == payment_id)
    )
    payment = result.scalar_one_or_none()
    
    if not payment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pago no encontrado",
        )
    
    return _to_response(payment)


@router.patch("/{payment_id}", response_model=PaymentResponse)
async def update_payment(
    payment_id: str,
    request: UpdatePaymentRequest,
    db: AsyncSession = Depends(get_db),
) -> PaymentResponse:
    """Update a payment status."""
    result = await db.execute(
        select(Payment).where(Payment.id == payment_id)
    )
    payment = result.scalar_one_or_none()
    
    if not payment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pago no encontrado",
        )
    
    payment.status = request.status
    
    if request.webpay_token:
        payment.webpay_token = request.webpay_token
    if request.webpay_order:
        payment.webpay_order = request.webpay_order
    
    if request.status == "authorized":
        payment.confirmed_at = datetime.utcnow()
    
    return _to_response(payment)


@router.get("/optimization/{optimization_id}/status", response_model=PaymentStatusResponse)
async def check_payment_status(
    optimization_id: str,
    db: AsyncSession = Depends(get_db),
) -> PaymentStatusResponse:
    """Check if an optimization has a valid payment."""
    result = await db.execute(
        select(Payment)
        .where(
            Payment.optimization_id == optimization_id,
            Payment.status == "authorized",
        )
    )
    payment = result.scalar_one_or_none()
    
    if payment:
        return PaymentStatusResponse(
            has_valid_payment=True,
            payment_id=payment.id,
            status=payment.status,
        )
    
    return PaymentStatusResponse(
        has_valid_payment=False,
        payment_id=None,
        status=None,
    )


def _to_response(payment: Payment) -> PaymentResponse:
    """Convert Payment model to response schema."""
    return PaymentResponse(
        id=payment.id,
        optimization_id=payment.optimization_id,
        user_id=payment.user_id,
        amount=payment.amount,
        currency=payment.currency,
        status=payment.status,
        webpay_token=payment.webpay_token,
        webpay_order=payment.webpay_order,
        created_at=payment.created_at,
        confirmed_at=payment.confirmed_at,
    )
