"""DOCX generation router for internal API calls.

Handles DOCX generation requests from the web frontend.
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
from services.docx_generator import (
    DocxGenerationError,
    generate_docx,
)

# DOCX MIME type constant
DOCX_MIME_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"

router = APIRouter(prefix="/pdf", tags=["pdf"])

# Internal API key for server-to-server calls
INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY", "dev-internal-key")


class GeneratePDFRequest(BaseModel):
    """Request model for DOCX generation (legacy name for API compatibility)."""

    optimization_id: str = Field(description="ID of the optimization record")
    user_id: str = Field(description="ID of the user")
    optimized_cv: dict[str, Any] = Field(
        description="The cv_optimizado section from Claude analysis"
    )
    user_name: str | None = Field(default=None, description="User's name for DOCX header")
    user_email: str | None = Field(default=None, description="User's email for DOCX header")


class GeneratePDFResponse(BaseModel):
    """Response model for DOCX generation (legacy name for API compatibility)."""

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
    """Generate a DOCX from optimized CV content.

    This is an internal endpoint called by the web backend after payment.
    Requires X-Internal-Key header for authentication.

    Note: Legacy endpoint name kept for API compatibility. Now generates DOCX.

    Args:
        request: DOCX generation request with optimization data
        x_internal_key: Internal API key for authentication

    Returns:
        Response with success status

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
        # Generate DOCX (validates the data is correct)
        docx_buffer = generate_docx(
            optimized_cv=request.optimized_cv,
            user_name=request.user_name,
            user_email=request.user_email,
        )

        # For now, we don't upload to storage - download is generated on-demand
        # This simplifies the MVP and avoids storage costs
        return GeneratePDFResponse(
            success=True,
            storage_path=f"generated/{request.optimization_id}.docx",
        )

    except DocxGenerationError as e:
        return GeneratePDFResponse(
            success=False,
            error=e.message,
        )

    except Exception as e:
        return GeneratePDFResponse(
            success=False,
            error="Error interno generando DOCX",
        )


@router.post("/generate-download")
async def generate_pdf_download(
    request: GeneratePDFRequest,
    x_internal_key: str = Header(alias="X-Internal-Key"),
) -> Response:
    """Generate a DOCX and return it directly as a download.
    
    Note: Legacy endpoint name kept for API compatibility. Now generates DOCX.
    Returns the DOCX bytes directly for immediate download.
    """
    # Validate internal API key
    if x_internal_key != INTERNAL_API_KEY:
        raise HTTPException(
            status_code=401,
            detail="Token inválido",
        )

    try:
        # Generate DOCX
        docx_buffer = generate_docx(
            optimized_cv=request.optimized_cv,
            user_name=request.user_name,
            user_email=request.user_email,
        )

        return Response(
            content=docx_buffer.getvalue(),
            media_type=DOCX_MIME_TYPE,
            headers={
                "Content-Disposition": f'attachment; filename="cv-optimizado-{request.optimization_id[:8]}.docx"',
            },
        )

    except DocxGenerationError as e:
        raise HTTPException(
            status_code=500,
            detail=e.message,
        )


@router.patch("/update-template/{optimization_id}", response_model=UpdateTemplateResponse)
async def update_template(
    optimization_id: str,
    request: UpdateTemplateRequest,
    db: AsyncSession = Depends(get_db),
) -> UpdateTemplateResponse:
    """Update the template for an optimization.

    This endpoint allows updating the template selection before payment.
    No authentication required - this is a pre-payment action.

    Args:
        optimization_id: ID of the optimization record
        request: Template update request
        db: Database session

    Returns:
        Response with updated template or error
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
    """Download the optimized CV as DOCX.

    Generates a DOCX from the optimized_cv_json stored in the database.
    No authentication required - access control is handled by the Next.js proxy.

    Note: Legacy endpoint name kept for API compatibility. Now generates DOCX.

    Args:
        optimization_id: ID of the optimization record
        db: Database session

    Returns:
        DOCX file as download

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

        # Generate DOCX with the selected template
        docx_buffer = generate_docx(
            optimized_cv=optimized_cv,
            user_name=user_name,
            user_email=user_email,
            template_name=template_name,
        )

        # Create filename from cargo or generic
        cargo = opt.cargo or "optimizado"
        safe_cargo = cargo.replace(" ", "_")[:30]
        filename = f"CV_{safe_cargo}.docx"

        return Response(
            content=docx_buffer.getvalue(),
            media_type=DOCX_MIME_TYPE,
            headers={
                "Content-Disposition": f'attachment; filename="{filename}"',
            },
        )

    except HTTPException:
        raise
    except DocxGenerationError as e:
        raise HTTPException(
            status_code=500,
            detail=e.message,
        )
    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Error generando DOCX: {str(e)}",
        )
