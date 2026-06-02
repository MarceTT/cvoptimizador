"""Pydantic models for API requests and responses."""

from pydantic import BaseModel, Field


class AnalyzeRequest(BaseModel):
    """Request model for CV analysis."""

    cv_text: str = Field(min_length=200, description="Extracted text from CV PDF")
    job_description: str = Field(min_length=50, description="Job description text")
    cargo: str | None = Field(default=None, description="Job title (optional)")
    empresa: str | None = Field(default=None, description="Company name (optional)")


class OptimizedSections(BaseModel):
    """Optimized CV sections."""

    summary: str = Field(description="Optimized professional summary")
    experience: str = Field(description="Optimized work experience")
    skills: str = Field(description="Optimized skills section")


class AnalysisResult(BaseModel):
    """Result of CV analysis and optimization."""

    cv_optimizado: OptimizedSections = Field(description="Optimized CV sections")
    keywords_oferta: list[str] = Field(description="Keywords from job description")
    keywords_cv_original: list[str] = Field(description="Keywords already in CV")
    keywords_agregadas: list[str] = Field(description="Keywords added to CV")
    score_ats_antes: int = Field(ge=0, le=100, description="ATS score before optimization")
    score_ats_despues: int = Field(ge=0, le=100, description="ATS score after optimization")
    top_mejoras: list[str] = Field(description="Top 3 improvements made")


class SSEProgressEvent(BaseModel):
    """SSE progress event."""

    type: str = "progress"
    stage: str = Field(description="Current processing stage")
    progress: int = Field(ge=0, le=100, description="Progress percentage")


class SSEResultEvent(BaseModel):
    """SSE result event."""

    type: str = "result"
    id: str = Field(description="Optimization ID")
    result: AnalysisResult = Field(description="Analysis result")


class SSEErrorEvent(BaseModel):
    """SSE error event."""

    type: str = "error"
    error: str = Field(description="Error message")


class HealthResponse(BaseModel):
    """Health check response."""

    status: str = "ok"


# =============================================================================
# JOB OFFER ANALYSIS (standalone)
# =============================================================================


class JobOfferAnalysisRequest(BaseModel):
    """Request for standalone job offer analysis."""

    job_description: str = Field(min_length=40, description="Job description text")
    cargo: str | None = Field(default=None, description="Job title (optional)")
    empresa: str | None = Field(default=None, description="Company name (optional)")


class JobOfferAnalysisResponse(BaseModel):
    """Result of job offer analysis - keywords, seniority, requirements."""

    keywords: list[str] = Field(description="Important keywords for ATS matching")
    seniority: str = Field(description="Detected seniority level")
    seniority_indicators: list[str] = Field(description="Phrases indicating seniority")
    requirements: list[str] = Field(description="Key requirements from the offer")
    skills_technical: list[str] = Field(description="Technical skills mentioned")
    skills_soft: list[str] = Field(description="Soft skills mentioned")
    cargo_detected: str | None = Field(description="Job title if detected")
    empresa_detected: str | None = Field(description="Company if detected")
    modalidad: str = Field(default="no especificado", description="Work modality")
    sector: str = Field(default="general", description="Industry sector")
