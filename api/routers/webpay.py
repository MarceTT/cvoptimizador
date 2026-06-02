"""Webpay Plus payment integration endpoints.

Uses Transbank SDK for Webpay Plus transactions.
Sandbox credentials are used by default for development.
"""

import os
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from transbank.common.integration_type import IntegrationType
from transbank.common.options import WebpayOptions
from transbank.webpay.webpay_plus.transaction import Transaction

from db import get_db, Payment, Optimization
from services.app_logger import log_info, log_error, log_warn

router = APIRouter(prefix="/webpay", tags=["webpay"])


# =============================================================================
# CONFIG
# =============================================================================

# Sandbox credentials (public, from Transbank docs)
SANDBOX_COMMERCE_CODE = "597055555532"
SANDBOX_API_KEY = "579B532A7440BB0C9079DED94D31EA1615BACEB56610332264630D42D0A36B1C"


def get_webpay_options() -> WebpayOptions:
    """Get Webpay options based on environment."""
    commerce_code = os.getenv("TRANSBANK_COMMERCE_CODE", SANDBOX_COMMERCE_CODE)
    api_key = os.getenv("TRANSBANK_API_KEY", SANDBOX_API_KEY)
    env = os.getenv("TRANSBANK_ENVIRONMENT", "integration")
    
    integration_type = (
        IntegrationType.LIVE if env == "production" 
        else IntegrationType.TEST
    )
    
    return WebpayOptions(commerce_code, api_key, integration_type)


# Plan prices in CLP
PLAN_PRICES = {
    "single": 2990,
    "monthly": 9990,
    "semester": 39990,
}


# =============================================================================
# SCHEMAS
# =============================================================================


class CreateTransactionRequest(BaseModel):
    """Request to create a Webpay transaction."""
    optimization_id: str
    plan: str  # "single" | "monthly" | "semester"
    return_url: str


class CreateTransactionResponse(BaseModel):
    """Response with Webpay redirect info."""
    token: str
    url: str
    payment_id: str


class ConfirmTransactionRequest(BaseModel):
    """Request to confirm a transaction."""
    token_ws: str


class ConfirmTransactionResponse(BaseModel):
    """Response after confirming transaction."""
    status: str
    payment_id: str
    authorization_code: str | None = None
    response_code: int | None = None
    amount: int | None = None
    buy_order: str | None = None
    card_last_four: str | None = None
    message: str | None = None


class TransactionStatusResponse(BaseModel):
    """Transaction status check response."""
    status: str
    payment_id: str | None = None
    authorized: bool = False


# =============================================================================
# ENDPOINTS
# =============================================================================


@router.post("/create", response_model=CreateTransactionResponse)
async def create_transaction(
    request: CreateTransactionRequest,
    db: AsyncSession = Depends(get_db),
) -> CreateTransactionResponse:
    """Create a Webpay Plus transaction.
    
    1. Validates optimization exists
    2. Creates Payment record in DB
    3. Calls Transbank to get redirect URL
    4. Returns URL and token for frontend redirect
    """
    # Validate plan
    if request.plan not in PLAN_PRICES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Plan inválido: {request.plan}",
        )
    
    amount = PLAN_PRICES[request.plan]
    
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
    
    # Create Payment record
    payment = Payment(
        optimization_id=request.optimization_id,
        user_id=optimization.user_id,
        amount=amount,
        idempotency_key=f"webpay-{request.optimization_id}-{request.plan}-{datetime.utcnow().timestamp()}",
        status="pending",
    )
    db.add(payment)
    await db.flush()
    
    # Create Transbank transaction
    try:
        options = get_webpay_options()
        tx = Transaction(options)
        
        # buy_order max 26 chars - use short format
        buy_order = f"CV{int(datetime.utcnow().timestamp())}"
        
        response = tx.create(
            buy_order=buy_order,
            session_id=request.optimization_id,
            amount=amount,
            return_url=request.return_url,
        )
        
        # Response is a dict in newer SDK versions
        token = response["token"] if isinstance(response, dict) else response.token
        url = response["url"] if isinstance(response, dict) else response.url
        
        # Store token in payment
        payment.webpay_token = token
        payment.webpay_order = buy_order
        
        # Log payment initiation
        await log_info(
            db,
            source="webpay.py",
            message=f"Webpay transaction created: {buy_order}",
            user_id=optimization.user_id,
            optimization_id=request.optimization_id,
            metadata={"plan": request.plan, "amount": amount},
            request_path="/webpay/create",
            request_method="POST",
            response_status=200,
        )
        
        return CreateTransactionResponse(
            token=token,
            url=url,
            payment_id=payment.id,
        )
        
    except Exception as e:
        # Mark payment as failed
        payment.status = "failed"
        
        # Log error
        await log_error(
            db,
            source="webpay.py",
            message=f"Transbank connection error: {str(e)}",
            user_id=optimization.user_id if optimization else None,
            optimization_id=request.optimization_id,
            metadata={"error_type": type(e).__name__},
            request_path="/webpay/create",
            request_method="POST",
            response_status=502,
        )
        
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Error al conectar con Transbank: {str(e)}",
        )


@router.post("/confirm", response_model=ConfirmTransactionResponse)
async def confirm_transaction(
    request: ConfirmTransactionRequest,
    db: AsyncSession = Depends(get_db),
) -> ConfirmTransactionResponse:
    """Confirm a Webpay Plus transaction.
    
    Called after user returns from Webpay. Commits the transaction
    and updates payment/optimization status.
    """
    # Find payment by token
    result = await db.execute(
        select(Payment).where(Payment.webpay_token == request.token_ws)
    )
    payment = result.scalar_one_or_none()
    
    if not payment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pago no encontrado",
        )
    
    # Already processed?
    if payment.status in ("authorized", "rejected"):
        return ConfirmTransactionResponse(
            status=payment.status,
            payment_id=payment.id,
            message="Transacción ya procesada",
        )
    
    # Commit with Transbank
    try:
        options = get_webpay_options()
        tx = Transaction(options)
        
        response = tx.commit(request.token_ws)
        
        # Handle dict response from newer SDK
        if isinstance(response, dict):
            response_code = response.get("response_code", -1)
            status_str = response.get("status", "")
            auth_code = response.get("authorization_code")
            amount = response.get("amount")
            buy_order = response.get("buy_order")
            card_detail = response.get("card_detail", {})
        else:
            response_code = response.response_code
            status_str = response.status
            auth_code = response.authorization_code
            amount = response.amount
            buy_order = response.buy_order
            card_detail = getattr(response, "card_detail", {}) or {}
        
        # Check response code (0 = success)
        if response_code == 0 and status_str == "AUTHORIZED":
            payment.status = "authorized"
            payment.confirmed_at = datetime.utcnow()
            
            # Update optimization to mark as paid
            if payment.optimization_id:
                opt_result = await db.execute(
                    select(Optimization).where(
                        Optimization.id == payment.optimization_id
                    )
                )
                optimization = opt_result.scalar_one_or_none()
                if optimization:
                    optimization.status = "paid"
            
            # Get card last 4 digits if available
            card_last_four = None
            if card_detail:
                card_number = card_detail.get("card_number", "")
                if card_number:
                    card_last_four = card_number[-4:]
            
            # Log successful payment
            await log_info(
                db,
                source="webpay.py",
                message=f"Payment authorized: {buy_order}",
                user_id=payment.user_id,
                optimization_id=payment.optimization_id,
                metadata={
                    "authorization_code": auth_code,
                    "amount": amount,
                    "card_last_four": card_last_four,
                },
                request_path="/webpay/confirm",
                request_method="POST",
                response_status=200,
            )
            
            return ConfirmTransactionResponse(
                status="authorized",
                payment_id=payment.id,
                authorization_code=auth_code,
                response_code=response_code,
                amount=amount,
                buy_order=buy_order,
                card_last_four=card_last_four,
            )
        else:
            payment.status = "rejected"
            
            # Log rejected payment
            await log_warn(
                db,
                source="webpay.py",
                message=f"Payment rejected: {buy_order}",
                user_id=payment.user_id,
                optimization_id=payment.optimization_id,
                metadata={"response_code": response_code},
                request_path="/webpay/confirm",
                request_method="POST",
                response_status=200,
            )
            
            return ConfirmTransactionResponse(
                status="rejected",
                payment_id=payment.id,
                response_code=response_code,
                message=f"Transacción rechazada (código: {response_code})",
            )
            
    except Exception as e:
        payment.status = "failed"
        
        # Log error
        await log_error(
            db,
            source="webpay.py",
            message=f"Transbank confirmation error: {str(e)}",
            user_id=payment.user_id,
            optimization_id=payment.optimization_id,
            metadata={"error_type": type(e).__name__, "token": request.token_ws[:10] + "..."},
            request_path="/webpay/confirm",
            request_method="POST",
            response_status=502,
        )
        
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Error al confirmar con Transbank: {str(e)}",
        )


@router.get("/status/{token}", response_model=TransactionStatusResponse)
async def get_transaction_status(
    token: str,
    db: AsyncSession = Depends(get_db),
) -> TransactionStatusResponse:
    """Get the status of a transaction by token.
    
    Useful for checking if a payment was already processed.
    """
    result = await db.execute(
        select(Payment).where(Payment.webpay_token == token)
    )
    payment = result.scalar_one_or_none()
    
    if not payment:
        return TransactionStatusResponse(
            status="not_found",
            authorized=False,
        )
    
    return TransactionStatusResponse(
        status=payment.status,
        payment_id=payment.id,
        authorized=payment.status == "authorized",
    )
