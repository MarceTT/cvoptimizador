"""CV analysis endpoint with SSE streaming.

Accepts PDF upload + job description, streams progress via SSE,
returns optimization results. Persists results to database.
"""

import json
import logging
import uuid
from typing import Annotated

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status
from fastapi.responses import StreamingResponse
from sqlalchemy import select

from db import async_session, Optimization
from middleware.auth import OptionalUser
from schemas import JobOfferAnalysisRequest, JobOfferAnalysisResponse
from services.llm import analyze_cv_streaming, _analyze_offer, LLMError
from services.document_extractor import DocumentExtractionError, extract_text
from services.app_logger import log_info, log_error

logger = logging.getLogger(__name__)

router = APIRouter(prefix="/analyze", tags=["analysis"])

# Limits
MAX_FILE_SIZE = 5 * 1024 * 1024  # 5MB
MAX_JD_LENGTH = 10000  # Reasonable limit for job descriptions


async def sse_generator(
    cv_text: str,
    job_description: str,
    optimization_id: str,
    user_id: str | None,
    cargo: str | None = None,
    empresa: str | None = None,
):
    """Generate SSE events for CV analysis.

    Yields SSE-formatted events for progress and final result.
    Persists results to database at start and end of analysis.
    """
    # Create optimization record at START with status='processing'
    async with async_session() as db:
        optimization = Optimization(
            id=optimization_id,
            user_id=user_id,
            original_cv_text=cv_text,
            job_description=job_description,
            cargo=cargo,
            empresa=empresa,
            status="processing",
        )
        db.add(optimization)
        
        # Log optimization start
        await log_info(
            db,
            source="analyze.py",
            message=f"Optimization started for cargo: {cargo or 'N/A'}",
            user_id=user_id,
            optimization_id=optimization_id,
            metadata={"empresa": empresa},
            request_path="/analyze",
            request_method="POST",
        )
        
        await db.commit()
        logger.info(f"Created optimization {optimization_id} with status=processing")

    # Track if we got a result to update DB at the end
    final_result_data: dict | None = None
    error_message: str | None = None

    try:
        # Run LLM analysis with streaming
        async for event in analyze_cv_streaming(cv_text, job_description, cargo, empresa):
            if event["type"] == "progress":
                yield _format_sse({
                    "type": "progress",
                    "data": {
                        "stage": event["stage"],
                        "progress": event["progress"],
                        "message": event.get("message", ""),
                    },
                })

            elif event["type"] == "result":
                # Include the optimization ID in the result
                result_data = event["data"]
                
                # Get preview (free) and paid content
                preview = result_data.get("preview_gratuito", {})
                paid = result_data.get("contenido_pagado", {})
                
                # Compute derived fields
                score_before = result_data.get("score_ats_antes", preview.get("score_original", 0))
                score_after = result_data.get("score_ats_despues", preview.get("score_optimizado", 0))
                keywords_added = result_data.get("keywords_agregadas", [])
                keywords_existing = result_data.get("keywords_cv_original", [])
                keywords_missing = [
                    k
                    for k in result_data.get("keywords_oferta", [])
                    if k not in keywords_added and k not in keywords_existing
                ]
                suggestions = result_data.get("top_mejoras", [])
                optimized_sections = result_data.get("cv_optimizado", {})
                
                # Extract LLM usage data if available
                llm_usage = result_data.get("llm_usage", {})
                
                # Store for DB update after yield
                final_result_data = {
                    "score_before": score_before,
                    "score_after": score_after,
                    "keywords_added": keywords_added,
                    "keywords_existing": keywords_existing,
                    "keywords_missing": keywords_missing,
                    "suggestions": suggestions,
                    "optimized_cv_json": {
                        "sections": optimized_sections,
                        "preview_gratuito": preview,
                        "contenido_pagado": paid,
                    },
                    # LLM cost tracking fields
                    "tokens_input": llm_usage.get("tokens_input"),
                    "tokens_output": llm_usage.get("tokens_output"),
                    "llm_cost_usd": llm_usage.get("cost_usd"),
                    "llm_duration_ms": llm_usage.get("duration_ms"),
                    "llm_model": llm_usage.get("model"),
                }
                
                yield _format_sse({
                    "type": "result",
                    "data": {
                        "id": optimization_id,
                        "result": {
                            # Job context
                            "cargo": cargo,
                            "empresa": empresa,
                            
                            # Legacy fields (backward compat)
                            "score_before": score_before,
                            "score_after": score_after,
                            "keywords_added": keywords_added,
                            "keywords_existing": keywords_existing,
                            "keywords_missing": keywords_missing,
                            "optimized_sections": optimized_sections,
                            "suggestions": suggestions,
                            
                            # New 3-stage pipeline fields
                            "preview_gratuito": preview,
                            "contenido_pagado": paid,
                        },
                    },
                })

            elif event["type"] == "error":
                error_message = event.get("error", "Error desconocido")
                yield _format_sse({
                    "type": "error", 
                    "data": {"error": error_message},
                })

    except Exception as e:
        error_message = str(e)
        logger.exception(f"Error in SSE generator for {optimization_id}: {e}")
        
        # Log error to database
        async with async_session() as db:
            await log_error(
                db,
                source="analyze.py",
                message=f"Optimization failed: {error_message}",
                user_id=user_id,
                optimization_id=optimization_id,
                metadata={"error_type": type(e).__name__},
                request_path="/analyze",
                request_method="POST",
                response_status=500,
            )
            await db.commit()
        
        yield _format_sse({
            "type": "error",
            "data": {"error": "Error interno del servidor"},
        })

    finally:
        # Update optimization record at END
        async with async_session() as db:
            result = await db.execute(
                select(Optimization).where(Optimization.id == optimization_id)
            )
            optimization = result.scalar_one_or_none()
            
            if optimization:
                if final_result_data:
                    # Success - update with results
                    optimization.score_before = final_result_data["score_before"]
                    optimization.score_after = final_result_data["score_after"]
                    optimization.keywords_added = final_result_data["keywords_added"]
                    optimization.keywords_existing = final_result_data["keywords_existing"]
                    optimization.keywords_missing = final_result_data["keywords_missing"]
                    optimization.suggestions = final_result_data["suggestions"]
                    optimization.optimized_cv_json = final_result_data["optimized_cv_json"]
                    optimization.status = "completed"
                    
                    # LLM cost tracking
                    optimization.tokens_input = final_result_data.get("tokens_input")
                    optimization.tokens_output = final_result_data.get("tokens_output")
                    optimization.llm_cost_usd = final_result_data.get("llm_cost_usd")
                    optimization.llm_duration_ms = final_result_data.get("llm_duration_ms")
                    optimization.llm_model = final_result_data.get("llm_model")
                    
                    # Log completion
                    await log_info(
                        db,
                        source="analyze.py",
                        message=f"Optimization completed. Score: {final_result_data['score_before']} -> {final_result_data['score_after']}",
                        user_id=user_id,
                        optimization_id=optimization_id,
                        metadata={
                            "llm_cost_usd": final_result_data.get("llm_cost_usd"),
                            "llm_duration_ms": final_result_data.get("llm_duration_ms"),
                            "llm_model": final_result_data.get("llm_model"),
                        },
                        request_path="/analyze",
                        request_method="POST",
                        response_status=200,
                    )
                    
                    logger.info(
                        f"Updated optimization {optimization_id} with status=completed, "
                        f"LLM cost: ${final_result_data.get('llm_cost_usd', 0):.6f}"
                    )
                elif error_message:
                    # Error - mark as failed
                    optimization.status = "failed"
                    optimization.optimized_cv_json = {"error": error_message}
                    
                    # Log failure
                    await log_error(
                        db,
                        source="analyze.py",
                        message=f"Optimization failed: {error_message}",
                        user_id=user_id,
                        optimization_id=optimization_id,
                        request_path="/analyze",
                        request_method="POST",
                        response_status=500,
                    )
                    
                    logger.warning(f"Updated optimization {optimization_id} with status=failed: {error_message}")
                else:
                    # No result and no error - unexpected, mark as failed
                    optimization.status = "failed"
                    logger.warning(f"Updated optimization {optimization_id} with status=failed (no result)")
                
                await db.commit()


def _format_sse(data: dict) -> str:
    """Format data as SSE event."""
    return f"data: {json.dumps(data)}\n\n"


@router.post("")
async def analyze_endpoint(
    cv: Annotated[UploadFile, File(description="CV file (PDF or DOCX)")],
    job_description: Annotated[str, Form(description="Job description text")],
    cargo: Annotated[str | None, Form(description="Job title (optional)")] = None,
    empresa: Annotated[str | None, Form(description="Company name (optional)")] = None,
    user: OptionalUser = None,
) -> StreamingResponse:
    """Analyze a CV against a job description.

    Accepts a PDF file and job description, returns SSE stream with
    progress updates and final optimization result.

    The response is a Server-Sent Events stream with the following event types:
    - progress: {"type": "progress", "stage": str, "progress": int}
    - result: {"type": "result", "id": str, "result": AnalysisResult}
    - error: {"type": "error", "error": str}
    """
    # Validate file type
    allowed_types = [
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ]
    allowed_extensions = [".pdf", ".docx"]
    
    filename = cv.filename or "cv.pdf"
    file_ext = filename.lower().split(".")[-1] if "." in filename else ""
    
    if cv.content_type not in allowed_types and f".{file_ext}" not in allowed_extensions:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Solo se aceptan archivos PDF o DOCX",
        )

    # Validate job description
    if not job_description.strip():
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Ingresá la descripción del puesto",
        )

    if len(job_description.strip()) < 50:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Descripción muy corta (mín 50 caracteres)",
        )

    if len(job_description) > MAX_JD_LENGTH:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Descripción muy larga",
        )

    # Read and validate PDF
    try:
        content = await cv.read()

        # Check size before processing
        if len(content) > MAX_FILE_SIZE:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Archivo muy grande (máx 5MB)",
            )

        # Extract text
        extraction = extract_text(content, cv.filename or "cv.pdf")

    except DocumentExtractionError as e:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=e.message,
        )

    # Generate optimization ID
    optimization_id = str(uuid.uuid4())

    # Return SSE stream
    # user_id is None for anonymous users (not "anonymous" string)
    user_id = user.id if user else None
    return StreamingResponse(
        sse_generator(
            cv_text=extraction.text,
            job_description=job_description,
            optimization_id=optimization_id,
            user_id=user_id,
            cargo=cargo,
            empresa=empresa,
        ),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",  # Disable nginx buffering
        },
    )


@router.post("/job-offer", response_model=JobOfferAnalysisResponse)
async def analyze_job_offer(request: JobOfferAnalysisRequest) -> JobOfferAnalysisResponse:
    """Analyze a job offer to extract keywords, seniority, and requirements.
    
    This is a standalone analysis without CV - useful for understanding
    what an ATS will look for before optimizing a CV.
    """
    try:
        analysis, _usage = await _analyze_offer(
            job_description=request.job_description,
            cargo=request.cargo or "",
            empresa=request.empresa or "",
        )
        
        # Combine all keywords in priority order
        all_keywords = (
            analysis.keywords_excluyentes +
            analysis.keywords_importantes +
            analysis.keywords_bonus
        )
        
        # Determine seniority indicators from the offer
        seniority_map = {
            "junior": ["junior", "entry level", "recién egresado", "sin experiencia"],
            "mid": ["semi senior", "2-3 años", "3-5 años", "experiencia intermedia"],
            "senior": ["senior", "5+ años", "amplia experiencia", "sólida experiencia"],
            "lead": ["lead", "líder", "tech lead", "team lead", "coordinador"],
            "staff": ["staff", "principal", "architect", "gerente", "director"],
        }
        seniority_indicators = seniority_map.get(analysis.nivel_seniority, [])
        
        return JobOfferAnalysisResponse(
            keywords=all_keywords,
            seniority=analysis.nivel_seniority,
            seniority_indicators=seniority_indicators,
            requirements=analysis.keywords_excluyentes,  # Excludent = required
            skills_technical=analysis.habilidades_tecnicas,
            skills_soft=analysis.habilidades_blandas,
            cargo_detected=analysis.titulos_aceptados[0] if analysis.titulos_aceptados else None,
            empresa_detected=request.empresa,
            modalidad=analysis.modalidad,
            sector=analysis.sector_industria,
        )
        
    except LLMError as e:
        logger.error(f"LLM error analyzing job offer: {e.message}")
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"Error al analizar la oferta: {e.message}",
        )
