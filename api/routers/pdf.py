"""PDF generation router for internal API calls.

Handles PDF generation requests from the web frontend.
This is an internal endpoint called server-side after payment confirmation.
"""

import os
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Header
from fastapi.responses import Response
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from db import get_db, Optimization

# Valid template names
TemplateName = Literal["clasico", "moderno", "ejecutivo"]
from services.pdf_generator import (
    PDFGenerationError,
    generate_pdf,
    upload_to_storage,
)

# Check if we're in dev mode (no Supabase)
SUPABASE_URL = os.getenv("SUPABASE_URL")
IS_DEV_MODE = not SUPABASE_URL

router = APIRouter(prefix="/pdf", tags=["pdf"])

# Internal API key for server-to-server calls
INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY", "dev-internal-key")


class GeneratePDFRequest(BaseModel):
    """Request model for PDF generation."""

    optimization_id: str = Field(description="ID of the optimization record")
    user_id: str = Field(description="ID of the user")
    optimized_cv: dict[str, Any] = Field(
        description="The cv_optimizado section from Claude analysis"
    )
    user_name: str | None = Field(default=None, description="User's name for PDF header")
    user_email: str | None = Field(default=None, description="User's email for PDF header")


class GeneratePDFResponse(BaseModel):
    """Response model for PDF generation."""

    success: bool
    storage_path: str | None = None
    error: str | None = None


class UpdateTemplateRequest(BaseModel):
    """Request model for template update."""

    template: TemplateName = Field(description="Template name: clasico, moderno, or ejecutivo")


class UpdateTemplateResponse(BaseModel):
    """Response model for template update."""

    success: bool
    template: str | None = None
    error: str | None = None


@router.post("/generate", response_model=GeneratePDFResponse)
async def generate_pdf_endpoint(
    request: GeneratePDFRequest,
    x_internal_key: str = Header(alias="X-Internal-Key"),
) -> GeneratePDFResponse:
    """Generate a PDF from optimized CV content and upload to storage.

    This is an internal endpoint called by the web backend after payment.
    Requires X-Internal-Key header for authentication.

    Args:
        request: PDF generation request with optimization data
        x_internal_key: Internal API key for authentication

    Returns:
        Response with storage path or error

    Raises:
        HTTPException: 401 if unauthorized, 500 on generation failure
    """
    # Validate internal API key
    if x_internal_key != INTERNAL_API_KEY:
        raise HTTPException(
            status_code=401,
            detail="Token inválido",
        )

    try:
        # Generate PDF
        pdf_bytes = generate_pdf(
            optimized_cv=request.optimized_cv,
            user_name=request.user_name,
            user_email=request.user_email,
        )

        # Upload to Supabase Storage
        storage_path = await upload_to_storage(
            pdf_bytes=pdf_bytes,
            user_id=request.user_id,
            optimization_id=request.optimization_id,
        )

        return GeneratePDFResponse(
            success=True,
            storage_path=storage_path,
        )

    except PDFGenerationError as e:
        return GeneratePDFResponse(
            success=False,
            error=e.message,
        )

    except Exception as e:
        # In dev mode, Supabase upload will fail - that's expected
        if IS_DEV_MODE and "storage" in str(e).lower():
            return GeneratePDFResponse(
                success=True,
                storage_path=f"dev/{request.optimization_id}.pdf",
            )
        return GeneratePDFResponse(
            success=False,
            error="Error interno generando PDF",
        )


@router.post("/generate-download")
async def generate_pdf_download(
    request: GeneratePDFRequest,
    x_internal_key: str = Header(alias="X-Internal-Key"),
) -> Response:
    """Generate a PDF and return it directly as a download.
    
    This endpoint is for dev mode where Supabase Storage is not available.
    Returns the PDF bytes directly instead of uploading to storage.
    """
    # Validate internal API key
    if x_internal_key != INTERNAL_API_KEY:
        raise HTTPException(
            status_code=401,
            detail="Token inválido",
        )

    try:
        # Generate PDF
        pdf_bytes = generate_pdf(
            optimized_cv=request.optimized_cv,
            user_name=request.user_name,
            user_email=request.user_email,
        )

        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f'attachment; filename="cv-optimizado-{request.optimization_id[:8]}.pdf"',
            },
        )

    except PDFGenerationError as e:
        raise HTTPException(
            status_code=500,
            detail=e.message,
        )


@router.patch("/update-template/{optimization_id}", response_model=UpdateTemplateResponse)
async def update_template(
    optimization_id: str,
    request: UpdateTemplateRequest,
    x_internal_key: str = Header(alias="X-Internal-Key"),
    db: AsyncSession = Depends(get_db),
) -> UpdateTemplateResponse:
    """Update the template for an optimization.

    This endpoint allows updating the template selection after the initial
    optimization was created. Used by the frontend template selector.

    Args:
        optimization_id: ID of the optimization record
        request: Template update request
        x_internal_key: Internal API key for authentication
        db: Database session

    Returns:
        Response with updated template or error
    """
    # Validate internal API key
    if x_internal_key != INTERNAL_API_KEY:
        raise HTTPException(
            status_code=401,
            detail="Token inválido",
        )

    try:
        # Get optimization from database
        result = await db.execute(
            select(Optimization).where(Optimization.id == optimization_id)
        )
        opt = result.scalar_one_or_none()

        if not opt:
            raise HTTPException(
                status_code=404,
                detail="Optimización no encontrada",
            )

        # Update template
        opt.template = request.template
        await db.commit()

        return UpdateTemplateResponse(
            success=True,
            template=opt.template,
        )

    except HTTPException:
        raise
    except Exception as e:
        await db.rollback()
        return UpdateTemplateResponse(
            success=False,
            error=f"Error actualizando template: {str(e)}",
        )


@router.get("/download/{optimization_id}")
async def download_pdf(
    optimization_id: str,
    db: AsyncSession = Depends(get_db),
) -> Response:
    """Download the optimized CV as PDF.

    Generates a PDF from the optimized_cv_json stored in the database.
    No authentication required - access control is handled by the Next.js proxy.

    Args:
        optimization_id: ID of the optimization record
        db: Database session

    Returns:
        PDF file as download

    Raises:
        HTTPException: 404 if not found, 400 if no optimized CV, 500 on error
    """
    try:
        # Get optimization from database
        result = await db.execute(
            select(Optimization).where(Optimization.id == optimization_id)
        )
        opt = result.scalar_one_or_none()

        if not opt:
            raise HTTPException(
                status_code=404,
                detail="Optimizacion no encontrada",
            )

        if not opt.optimized_cv_json:
            raise HTTPException(
                status_code=400,
                detail="CV optimizado no disponible",
            )

        # Extract user info from optimization if available
        user_name = None
        user_email = None

        # Extract the CV sections from optimized_cv_json
        # Structure is: {contenido_pagado, preview_gratuito, sections: {name, contact, sections: [...]}}
        raw_cv = opt.optimized_cv_json
        if isinstance(raw_cv, dict) and "sections" in raw_cv:
            # Get the inner sections object which has name, contact, sections
            optimized_cv = raw_cv.get("sections", {})
        else:
            # Fallback to legacy format
            optimized_cv = raw_cv if isinstance(raw_cv, dict) else {}
        
        if isinstance(optimized_cv, dict):
            user_name = optimized_cv.get("name")

        # Get template from optimization record (defaults to "clasico")
        template_name = getattr(opt, "template", "clasico") or "clasico"

        # Generate PDF with the selected template
        pdf_bytes = generate_pdf(
            optimized_cv=optimized_cv,
            user_name=user_name,
            user_email=user_email,
            template_name=template_name,
        )

        # Create filename from cargo or generic
        cargo = opt.cargo or "optimizado"
        safe_cargo = cargo.replace(" ", "_")[:30]
        filename = f"CV_{safe_cargo}.pdf"

        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={
                "Content-Disposition": f'attachment; filename="{filename}"',
            },
        )

    except HTTPException:
        raise
    except PDFGenerationError as e:
        raise HTTPException(
            status_code=500,
            detail=e.message,
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error generando PDF: {str(e)}",
        )
