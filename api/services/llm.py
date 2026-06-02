"""LLM service with 3-stage pipeline for CV optimization.

Architecture:
1. Prompt 1 (Analyst): Analyze job offer → extract keywords & requirements
2. Prompt 2 (Optimizer): Rewrite CV using analysis → optimized content
3. Prompt 3 (Evaluator): Score both CVs → conversion-focused results
"""

import json
import logging
import os
import time
from collections.abc import AsyncGenerator
from dataclasses import dataclass, field
from decimal import Decimal
from typing import Any

import httpx

logger = logging.getLogger(__name__)

# Provider configuration
LLM_PROVIDER = os.getenv("LLM_PROVIDER", "nvidia")  # "nvidia", "anthropic", or "mock"
USE_MOCK = os.getenv("USE_MOCK_LLM", "false").lower() == "true" or LLM_PROVIDER == "mock"

# NVIDIA configuration
NVIDIA_API_URL = "https://integrate.api.nvidia.com/v1/chat/completions"
NVIDIA_API_KEY = os.getenv("NVIDIA_API_KEY")
NVIDIA_MODEL = os.getenv("NVIDIA_MODEL", "meta/llama-3.3-70b-instruct")

# Anthropic configuration
ANTHROPIC_API_URL = "https://api.anthropic.com/v1/messages"
ANTHROPIC_API_KEY = os.getenv("ANTHROPIC_API_KEY")
ANTHROPIC_MODEL = "claude-sonnet-4-20250514"

# Common settings
LLM_TIMEOUT = 120.0  # seconds (increased for 3-stage pipeline)
MAX_RETRIES = 1


class LLMError(Exception):
    """Custom exception for LLM API errors."""

    def __init__(self, message: str, code: str, retryable: bool = False):
        self.message = message
        self.code = code
        self.retryable = retryable
        super().__init__(message)


# =============================================================================
# LLM USAGE TRACKING
# =============================================================================


# Pricing per million tokens (USD)
LLM_PRICING = {
    # Claude Sonnet 4
    "claude-sonnet-4-20250514": {"input": 3.0, "output": 15.0},
    # Claude 3.5 Sonnet
    "claude-3-5-sonnet-20241022": {"input": 3.0, "output": 15.0},
    "claude-3-5-sonnet": {"input": 3.0, "output": 15.0},
    # Claude 3 Haiku
    "claude-3-haiku-20240307": {"input": 0.25, "output": 1.25},
    "claude-3-haiku": {"input": 0.25, "output": 1.25},
    # NVIDIA models (approximate, varies by model)
    "meta/llama-3.3-70b-instruct": {"input": 0.0, "output": 0.0},  # Free tier
}


@dataclass
class LLMUsage:
    """Token usage and cost from an LLM API call."""
    input_tokens: int = 0
    output_tokens: int = 0
    model: str = ""
    duration_ms: int = 0
    
    @property
    def cost_usd(self) -> Decimal:
        """Calculate cost in USD based on model pricing."""
        pricing = LLM_PRICING.get(self.model, LLM_PRICING.get("claude-sonnet-4-20250514"))
        if not pricing:
            return Decimal("0")
        input_cost = Decimal(str(self.input_tokens)) * Decimal(str(pricing["input"])) / Decimal("1000000")
        output_cost = Decimal(str(self.output_tokens)) * Decimal(str(pricing["output"])) / Decimal("1000000")
        return input_cost + output_cost
    
    def __add__(self, other: "LLMUsage") -> "LLMUsage":
        """Combine usage from multiple calls."""
        return LLMUsage(
            input_tokens=self.input_tokens + other.input_tokens,
            output_tokens=self.output_tokens + other.output_tokens,
            model=self.model or other.model,
            duration_ms=self.duration_ms + other.duration_ms,
        )


# =============================================================================
# DATA CLASSES
# =============================================================================


@dataclass
class OfferAnalysis:
    """Result of job offer analysis (Prompt 1)."""
    keywords_excluyentes: list[str] = field(default_factory=list)
    keywords_importantes: list[str] = field(default_factory=list)
    keywords_bonus: list[str] = field(default_factory=list)
    titulos_aceptados: list[str] = field(default_factory=list)
    anos_experiencia_minimo: int = 0
    habilidades_tecnicas: list[str] = field(default_factory=list)
    habilidades_blandas: list[str] = field(default_factory=list)
    nivel_seniority: str = "mid"
    modalidad: str = "no especificado"
    sector_industria: str = "general"
    terminos_chilenos_clave: list[str] = field(default_factory=list)
    red_flags_cv: list[str] = field(default_factory=list)


@dataclass
class OptimizationResult:
    """Result of CV optimization (Prompt 2)."""
    cv_optimizado: dict = field(default_factory=dict)  # Structured CV with sections
    cambios_realizados: list[str] = field(default_factory=list)
    keywords_existentes: list[str] = field(default_factory=list)  # Keywords CV already had
    keywords_insertadas: list[str] = field(default_factory=list)  # Keywords we added
    secciones_reorganizadas: bool = False
    metricas_agregadas: list[str] = field(default_factory=list)


@dataclass
class Mejora:
    """A single improvement with before/after example."""
    mejora: str = ""
    impacto: str = ""
    ejemplo: str = ""


@dataclass
class EvaluationResult:
    """Result of CV evaluation (Prompt 3)."""
    score_original: int = 0
    score_optimizado: int = 0
    diferencia: int = 0
    nivel_original: str = "Bajo"
    nivel_optimizado: str = "Alto"
    probabilidad_pasar_ats_antes: str = "0%"
    probabilidad_pasar_ats_despues: str = "0%"
    top_3_mejoras: list[Mejora] = field(default_factory=list)
    keywords_criticas_agregadas: list[str] = field(default_factory=list)
    advertencia: str | None = None


@dataclass
class FullAnalysisResult:
    """Complete result from 3-stage pipeline."""
    # Offer analysis
    analisis_oferta: OfferAnalysis
    
    # What user sees for FREE (before paying)
    preview_gratuito: dict[str, Any]
    
    # What user unlocks with payment
    contenido_pagado: dict[str, Any]
    
    # Legacy fields for backward compatibility
    cv_optimizado: dict[str, str] = field(default_factory=dict)
    keywords_oferta: list[str] = field(default_factory=list)
    keywords_cv_original: list[str] = field(default_factory=list)
    keywords_agregadas: list[str] = field(default_factory=list)
    score_ats_antes: int = 0
    score_ats_despues: int = 0
    top_mejoras: list[str] = field(default_factory=list)


# For backward compatibility
AnalysisResult = FullAnalysisResult


# =============================================================================
# PROMPTS
# =============================================================================


PROMPT_ANALIZAR_OFERTA = """
Eres un experto en reclutamiento y sistemas ATS.

OFERTA LABORAL A ANALIZAR:
{oferta_laboral}

CARGO: {cargo}
EMPRESA: {empresa}

INSTRUCCIONES:
1. Extrae SOLO keywords que aparecen EXPLÍCITAMENTE en el texto de la oferta
2. NO inventes keywords ni agregues términos que no estén en la oferta
3. NO incluyas nombres de plataformas de empleo (LinkedIn, Computrabajo, etc.)
4. NO incluyas palabras genéricas como "no especificado", "general", etc.
5. Enfócate en: tecnologías, herramientas, metodologías, habilidades específicas

Responde SOLO con JSON válido:

{{
  "keywords_excluyentes": [
    "tecnologías o skills que la oferta marca como REQUISITO OBLIGATORIO"
  ],
  "keywords_importantes": [
    "skills o experiencias que la oferta menciona como importantes"
  ],
  "keywords_bonus": [
    "skills deseables o 'nice to have' que menciona la oferta"
  ],
  "titulos_aceptados": [
    "títulos o carreras que menciona la oferta"
  ],
  "anos_experiencia_minimo": 0,
  "habilidades_tecnicas": [
    "SOLO tecnologías, lenguajes, frameworks, herramientas mencionadas"
  ],
  "habilidades_blandas": [
    "SOLO soft skills mencionadas explícitamente en la oferta"
  ],
  "nivel_seniority": "junior | mid | senior | lead | staff",
  "modalidad": "presencial | híbrido | remoto | no especificado",
  "sector_industria": "tecnología | fintech | salud | retail | otro",
  "terminos_chilenos_clave": [],
  "red_flags_cv": []
}}

IMPORTANTE: Si algo no está en la oferta, deja el array vacío []. NO inventes.
"""


PROMPT_OPTIMIZAR_CV = """
Eres un experto en optimización de CVs para sistemas ATS.

ANÁLISIS DE LA OFERTA:
Keywords obligatorias: {keywords_excluyentes}
Keywords importantes: {keywords_importantes}
Habilidades técnicas buscadas: {habilidades_tecnicas}
Nivel seniority: {nivel_seniority}
Sector: {sector_industria}

CV ORIGINAL DEL CANDIDATO:
{cv_texto}

CARGO AL QUE POSTULA: {cargo}
EMPRESA: {empresa}

INSTRUCCIONES CRÍTICAS:
1. INCLUYE ABSOLUTAMENTE TODAS LAS EXPERIENCIAS LABORALES del CV original
2. INCLUYE TODA LA EDUCACIÓN del CV original
3. INCLUYE TODAS LAS HABILIDADES del CV original
4. NO resumas ni elimines contenido - el CV optimizado debe tener TODO
5. Reformula el texto usando las keywords de la oferta donde sea natural
6. NO inventes experiencias, fechas ni empresas
7. Agrega las keywords en "highlights" solo donde aplican

ESTRUCTURA:
- "role": para títulos de experiencia (CARGO — Empresa · Fechas)
- "li": para bullets de logros
- "p": para párrafos

IMPORTANTE: Si el CV tiene 6 experiencias, el JSON debe tener 6 experiencias.
Si tiene 2 títulos de educación, debe tener 2 títulos.

Responde SOLO con JSON válido:
{{
  "cv_optimizado": {{
    "name": "Nombre del candidato",
    "contact": "email · teléfono · web · ubicación",
    "sections": [
      {{
        "title": "RESUMEN PROFESIONAL",
        "items": [
          {{"type": "p", "text": "...", "highlights": ["keyword1"]}}
        ]
      }},
      {{
        "title": "HABILIDADES TÉCNICAS",
        "items": [
          {{"type": "li", "text": "Categoría: skill1, skill2, skill3", "highlights": ["skill_relevante"]}}
        ]
      }},
      {{
        "title": "EXPERIENCIA PROFESIONAL",
        "items": [
          {{"type": "role", "text": "CARGO — Empresa · Fechas"}},
          {{"type": "li", "text": "Logro 1", "highlights": []}},
          {{"type": "li", "text": "Logro 2", "highlights": ["keyword"]}},
          {{"type": "role", "text": "OTRO CARGO — Otra Empresa · Otras Fechas"}},
          {{"type": "li", "text": "Logro de este cargo", "highlights": []}}
        ]
      }},
      {{
        "title": "EDUCACIÓN",
        "items": [
          {{"type": "p", "text": "Título - Institución · Año"}},
          {{"type": "p", "text": "Otro Título - Otra Institución · Año"}}
        ]
      }}
    ]
  }},
  "cambios_realizados": [
    "descripción específica de cada cambio importante realizado"
  ],
  "keywords_existentes": ["keywords de la oferta que el CV ORIGINAL ya tenía"],
  "keywords_insertadas": ["keywords de la oferta que AGREGASTE al CV"],
  "secciones_reorganizadas": true,
  "metricas_agregadas": ["métrica 1 agregada", "métrica 2"]
}}
"""


PROMPT_EVALUAR_SCORE = """
Eres un evaluador experto de CVs para el mercado laboral chileno.

CV ORIGINAL:
{cv_original}

CV OPTIMIZADO:
{cv_optimizado}

KEYWORDS EXCLUYENTES DE LA OFERTA: {keywords_excluyentes}
KEYWORDS IMPORTANTES: {keywords_importantes}
HABILIDADES TÉCNICAS BUSCADAS: {habilidades_tecnicas}

Evalúa ambos CVs y calcula sus scores ATS de forma realista.

CRITERIOS DE SCORING:
- Keywords excluyentes presentes: 40 puntos máximo
- Keywords importantes presentes: 25 puntos máximo
- Estructura ATS-friendly: 15 puntos máximo
- Verbos de acción y logros cuantificados: 10 puntos máximo
- Resumen profesional con keywords: 10 puntos máximo

Responde SOLO con JSON:
{{
  "score_original": 38,
  "score_optimizado": 79,
  "diferencia": 41,
  "nivel_original": "Bajo | Medio | Alto",
  "nivel_optimizado": "Bajo | Medio | Alto",
  "probabilidad_pasar_ats_antes": "12%",
  "probabilidad_pasar_ats_despues": "74%",
  "top_3_mejoras": [
    {{
      "mejora": "descripción clara de qué cambió",
      "impacto": "por qué esto importa para el ATS",
      "ejemplo": "texto antes → texto después"
    }}
  ],
  "keywords_criticas_agregadas": ["kw1", "kw2"],
  "advertencia": "algo importante que el candidato debe saber (o null)"
}}
"""


# =============================================================================
# LLM PROVIDERS
# =============================================================================


async def _call_nvidia(prompt: str) -> tuple[str, LLMUsage]:
    """Call NVIDIA API.
    
    Returns:
        Tuple of (response text, usage data)
    """
    if not NVIDIA_API_KEY:
        raise LLMError("NVIDIA_API_KEY not configured", "config_error")

    headers = {
        "Authorization": f"Bearer {NVIDIA_API_KEY}",
        "Content-Type": "application/json",
    }

    payload = {
        "model": NVIDIA_MODEL,
        "messages": [
            {
                "role": "system",
                "content": "Sos un experto en recursos humanos y sistemas ATS chilenos. Siempre respondés en JSON válido sin markdown.",
            },
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.3,
        "max_tokens": 4000,
    }

    async with httpx.AsyncClient(timeout=LLM_TIMEOUT) as client:
        try:
            start_time = time.perf_counter()
            response = await client.post(NVIDIA_API_URL, headers=headers, json=payload)
            duration_ms = int((time.perf_counter() - start_time) * 1000)

            if response.status_code == 429:
                raise LLMError("Rate limit exceeded", "rate_limit", retryable=True)

            if response.status_code >= 500:
                raise LLMError(
                    f"Server error: {response.status_code}", "server_error", retryable=True
                )

            if response.status_code != 200:
                raise LLMError(
                    f"API error: {response.status_code} - {response.text}",
                    "api_error",
                )

            data = response.json()
            
            # Extract usage if available (NVIDIA OpenAI-compatible format)
            usage_data = data.get("usage", {})
            usage = LLMUsage(
                input_tokens=usage_data.get("prompt_tokens", 0),
                output_tokens=usage_data.get("completion_tokens", 0),
                model=NVIDIA_MODEL,
                duration_ms=duration_ms,
            )
            
            return data["choices"][0]["message"]["content"], usage

        except httpx.TimeoutException:
            raise LLMError("Request timeout", "timeout", retryable=True)
        except httpx.RequestError as e:
            raise LLMError(f"Request failed: {e}", "request_error", retryable=True)


async def _call_anthropic(prompt: str) -> tuple[str, LLMUsage]:
    """Call Anthropic Claude API.
    
    Returns:
        Tuple of (response text, usage data)
    """
    if not ANTHROPIC_API_KEY:
        raise LLMError("ANTHROPIC_API_KEY not configured", "config_error")

    headers = {
        "x-api-key": ANTHROPIC_API_KEY,
        "anthropic-version": "2023-06-01",
        "Content-Type": "application/json",
    }

    payload = {
        "model": ANTHROPIC_MODEL,
        "max_tokens": 4000,
        "messages": [{"role": "user", "content": prompt}],
    }

    async with httpx.AsyncClient(timeout=LLM_TIMEOUT) as client:
        try:
            start_time = time.perf_counter()
            response = await client.post(ANTHROPIC_API_URL, headers=headers, json=payload)
            duration_ms = int((time.perf_counter() - start_time) * 1000)

            if response.status_code == 429:
                raise LLMError("Rate limit exceeded", "rate_limit", retryable=True)

            if response.status_code >= 500:
                raise LLMError(
                    f"Server error: {response.status_code}", "server_error", retryable=True
                )

            if response.status_code != 200:
                raise LLMError(
                    f"API error: {response.status_code} - {response.text}",
                    "api_error",
                )

            data = response.json()
            
            # Extract usage from Anthropic response
            usage_data = data.get("usage", {})
            usage = LLMUsage(
                input_tokens=usage_data.get("input_tokens", 0),
                output_tokens=usage_data.get("output_tokens", 0),
                model=ANTHROPIC_MODEL,
                duration_ms=duration_ms,
            )
            
            logger.debug(
                f"Claude API call: {usage.input_tokens} in, {usage.output_tokens} out, "
                f"${usage.cost_usd:.6f}, {usage.duration_ms}ms"
            )
            
            return data["content"][0]["text"], usage

        except httpx.TimeoutException:
            raise LLMError("Request timeout", "timeout", retryable=True)
        except httpx.RequestError as e:
            raise LLMError(f"Request failed: {e}", "request_error", retryable=True)


async def _call_mock(prompt: str) -> tuple[str, LLMUsage]:
    """Return mock response for development/testing.
    
    Returns:
        Tuple of (response text, mock usage data)
    """
    import asyncio
    start_time = time.perf_counter()
    await asyncio.sleep(0.5)  # Simulate API delay
    duration_ms = int((time.perf_counter() - start_time) * 1000)
    
    # Mock usage (realistic token counts for CV optimization)
    mock_usage = LLMUsage(
        input_tokens=2000,
        output_tokens=1500,
        model="mock",
        duration_ms=duration_ms,
    )
    
    # Detect which prompt this is based on content
    if "OFERTA LABORAL A ANALIZAR" in prompt:
        return json.dumps({
            "keywords_excluyentes": ["Python", "Django", "PostgreSQL", "API REST"],
            "keywords_importantes": ["Docker", "AWS", "CI/CD", "testing"],
            "keywords_bonus": ["Kubernetes", "microservicios", "liderazgo técnico"],
            "titulos_aceptados": ["Ingeniería Civil en Computación", "Ingeniería en Informática"],
            "anos_experiencia_minimo": 3,
            "habilidades_tecnicas": ["Python", "Django", "PostgreSQL", "Docker", "AWS"],
            "habilidades_blandas": ["trabajo en equipo", "comunicación", "resolución de problemas"],
            "nivel_seniority": "senior",
            "modalidad": "híbrido",
            "sector_industria": "tecnología",
            "terminos_chilenos_clave": ["AFP", "Isapre", "colación"],
            "red_flags_cv": ["gaps sin explicar", "cambios frecuentes de trabajo", "CV muy largo"]
        }), mock_usage
    elif "TU TAREA:" in prompt and "Reescribir el CV" in prompt:
        return json.dumps({
            "cv_optimizado": {
                "name": "Camila Fuentes Vargas",
                "contact": "camila.fuentes@gmail.com · +56 9 8765 4321 · linkedin.com/in/camilafuentes · Santiago, Chile",
                "sections": [
                    {
                        "title": "RESUMEN PROFESIONAL",
                        "items": [
                            {
                                "type": "p",
                                "text": "Desarrolladora Backend Senior con 5+ años de experiencia en Python y Django, especializada en diseño de APIs REST escalables y bases de datos PostgreSQL. Experiencia comprobada liderando equipos técnicos y implementando soluciones en AWS con Docker.",
                                "highlights": ["Python", "Django", "APIs REST", "PostgreSQL", "AWS", "Docker"]
                            }
                        ]
                    },
                    {
                        "title": "HABILIDADES TÉCNICAS",
                        "items": [
                            {
                                "type": "p",
                                "text": "Python · Django · Django REST Framework · PostgreSQL · Docker · AWS (EC2, S3, RDS) · CI/CD · Git · testing automatizado",
                                "highlights": ["Python", "Django", "PostgreSQL", "Docker", "AWS", "CI/CD"]
                            }
                        ]
                    },
                    {
                        "title": "EXPERIENCIA",
                        "items": [
                            {
                                "type": "role",
                                "text": "Senior Backend Developer — Fintual · 2022 - Presente"
                            },
                            {
                                "type": "li",
                                "text": "Lideré equipo de 4 desarrolladores implementando APIs REST que procesan +50K transacciones diarias",
                                "highlights": ["APIs REST"]
                            },
                            {
                                "type": "li",
                                "text": "Optimicé queries PostgreSQL reduciendo tiempo de respuesta en 40%",
                                "highlights": ["PostgreSQL"]
                            },
                            {
                                "type": "li",
                                "text": "Implementé pipeline CI/CD con GitHub Actions y Docker, reduciendo tiempo de deploy en 60%",
                                "highlights": ["CI/CD", "Docker"]
                            },
                            {
                                "type": "role",
                                "text": "Backend Developer — Cornershop · 2019 - 2022"
                            },
                            {
                                "type": "li",
                                "text": "Desarrollé microservicios en Python/Django para sistema de delivery",
                                "highlights": ["Python", "Django"]
                            },
                            {
                                "type": "li",
                                "text": "Migré base de datos legacy a PostgreSQL, mejorando performance en 35%",
                                "highlights": ["PostgreSQL"]
                            },
                            {
                                "type": "li",
                                "text": "Implementé testing automatizado alcanzando 85% de cobertura",
                                "highlights": ["testing"]
                            }
                        ]
                    },
                    {
                        "title": "EDUCACIÓN",
                        "items": [
                            {
                                "type": "p",
                                "text": "Ingeniería Civil en Computación · Universidad de Chile · 2015 - 2019"
                            }
                        ]
                    }
                ]
            },
            "cambios_realizados": [
                "Agregué keywords excluyentes en el resumen: Python, Django, API REST, PostgreSQL",
                "Reorganicé secciones: Habilidades antes de Experiencia para ATS",
                "Cuantifiqué logros: +50K transacciones, 40% reducción, 60% mejora deploy",
                "Agregué Docker y AWS explícitamente en cada rol relevante"
            ],
            "keywords_existentes": ["Python", "Django", "Git", "testing"],
            "keywords_insertadas": ["API REST", "PostgreSQL", "Docker", "AWS", "CI/CD", "lideré equipo"],
            "secciones_reorganizadas": True,
            "metricas_agregadas": ["+50K transacciones diarias", "40% reducción tiempo respuesta", "60% reducción tiempo deploy", "85% cobertura testing"]
        }), mock_usage
    else:
        return json.dumps({
            "score_original": 47,
            "score_optimizado": 86,
            "diferencia": 39,
            "nivel_original": "Bajo",
            "nivel_optimizado": "Alto",
            "probabilidad_pasar_ats_antes": "18%",
            "probabilidad_pasar_ats_despues": "78%",
            "top_3_mejoras": [
                {
                    "mejora": "Keywords excluyentes en resumen profesional",
                    "impacto": "El ATS ahora detecta Python, Django y API REST en los primeros 100 caracteres",
                    "ejemplo": "Antes: 'Desarrolladora con experiencia' → Después: 'Desarrolladora Backend Senior con 5+ años en Python y Django'"
                },
                {
                    "mejora": "Logros cuantificados con métricas",
                    "impacto": "Los números específicos aumentan credibilidad y matching semántico",
                    "ejemplo": "Antes: 'Optimicé la base de datos' → Después: 'Optimicé queries PostgreSQL reduciendo tiempo de respuesta en 40%'"
                },
                {
                    "mejora": "Tecnologías clave visibles en cada experiencia",
                    "impacto": "Docker y AWS aparecen asociados a logros concretos, no solo listados",
                    "ejemplo": "Antes: skills genéricos → Después: 'Implementé pipeline CI/CD con GitHub Actions y Docker'"
                }
            ],
            "keywords_criticas_agregadas": ["API REST", "PostgreSQL", "Docker", "AWS", "CI/CD"],
            "advertencia": None
        }), mock_usage


async def call_llm(prompt: str) -> tuple[str, LLMUsage]:
    """Call the configured LLM provider.
    
    Returns:
        Tuple of (response text, usage data)
    """
    if USE_MOCK:
        return await _call_mock(prompt)
    elif LLM_PROVIDER == "nvidia":
        return await _call_nvidia(prompt)
    elif LLM_PROVIDER == "anthropic":
        return await _call_anthropic(prompt)
    else:
        raise LLMError(f"Unknown provider: {LLM_PROVIDER}", "config_error")


def _parse_json_response(content: str) -> dict:
    """Parse JSON from LLM response, handling common issues."""
    content = content.strip()
    if content.startswith("```json"):
        content = content[7:]
    if content.startswith("```"):
        content = content[3:]
    if content.endswith("```"):
        content = content[:-3]
    content = content.strip()

    try:
        return json.loads(content)
    except json.JSONDecodeError as e:
        import re
        match = re.search(r"\{[\s\S]*\}", content)
        if match:
            try:
                return json.loads(match.group())
            except json.JSONDecodeError:
                pass
        raise LLMError(f"Invalid JSON response: {e}", "parse_error")


# =============================================================================
# 3-STAGE PIPELINE
# =============================================================================


async def _analyze_offer(
    job_description: str,
    cargo: str,
    empresa: str,
) -> tuple[OfferAnalysis, LLMUsage]:
    """Stage 1: Analyze the job offer.
    
    Returns:
        Tuple of (analysis result, usage data)
    """
    prompt = PROMPT_ANALIZAR_OFERTA.format(
        oferta_laboral=job_description,
        cargo=cargo or "No especificado",
        empresa=empresa or "No especificada",
    )
    
    response, usage = await call_llm(prompt)
    data = _parse_json_response(response)
    
    analysis = OfferAnalysis(
        keywords_excluyentes=data.get("keywords_excluyentes", []),
        keywords_importantes=data.get("keywords_importantes", []),
        keywords_bonus=data.get("keywords_bonus", []),
        titulos_aceptados=data.get("titulos_aceptados", []),
        anos_experiencia_minimo=data.get("anos_experiencia_minimo", 0),
        habilidades_tecnicas=data.get("habilidades_tecnicas", []),
        habilidades_blandas=data.get("habilidades_blandas", []),
        nivel_seniority=data.get("nivel_seniority", "mid"),
        modalidad=data.get("modalidad", "no especificado"),
        sector_industria=data.get("sector_industria", "general"),
        terminos_chilenos_clave=data.get("terminos_chilenos_clave", []),
        red_flags_cv=data.get("red_flags_cv", []),
    )
    return analysis, usage


async def _optimize_cv(
    cv_text: str,
    analysis: OfferAnalysis,
    cargo: str,
    empresa: str,
) -> tuple[OptimizationResult, LLMUsage]:
    """Stage 2: Optimize the CV using offer analysis.
    
    Returns:
        Tuple of (optimization result, usage data)
    """
    prompt = PROMPT_OPTIMIZAR_CV.format(
        keywords_excluyentes=", ".join(analysis.keywords_excluyentes),
        keywords_importantes=", ".join(analysis.keywords_importantes),
        habilidades_tecnicas=", ".join(analysis.habilidades_tecnicas),
        nivel_seniority=analysis.nivel_seniority,
        sector_industria=analysis.sector_industria,
        terminos_chilenos_clave=", ".join(analysis.terminos_chilenos_clave),
        cv_texto=cv_text,
        cargo=cargo or "No especificado",
        empresa=empresa or "No especificada",
    )
    
    response, usage = await call_llm(prompt)
    data = _parse_json_response(response)
    
    # Handle both old string format and new structured format
    cv_data = data.get("cv_optimizado", {})
    if isinstance(cv_data, str):
        # Legacy format - convert to structured
        cv_data = _convert_legacy_cv(cv_data)
    
    result = OptimizationResult(
        cv_optimizado=cv_data,
        cambios_realizados=data.get("cambios_realizados", []),
        keywords_existentes=data.get("keywords_existentes", []),
        keywords_insertadas=data.get("keywords_insertadas", []),
        secciones_reorganizadas=data.get("secciones_reorganizadas", False),
        metricas_agregadas=data.get("metricas_agregadas", []),
    )
    return result, usage


def _convert_legacy_cv(cv_text: str) -> dict:
    """Convert legacy string CV format to structured format."""
    lines = cv_text.split("\\n")
    
    # Try to extract name from first line
    name = lines[0].strip() if lines else "Candidato"
    contact = lines[1].strip() if len(lines) > 1 else ""
    
    sections = []
    current_section = None
    current_items = []
    
    for line in lines[2:]:
        line = line.strip()
        if not line:
            continue
            
        # Detect section headers (all caps)
        if line.isupper() or line.upper() in ["RESUMEN PROFESIONAL", "EXPERIENCIA", "EXPERIENCIA LABORAL", 
                                                "HABILIDADES", "HABILIDADES TÉCNICAS", "EDUCACIÓN", 
                                                "CERTIFICACIONES", "FORMACIÓN"]:
            if current_section:
                sections.append({"title": current_section, "items": current_items})
            current_section = line.upper()
            current_items = []
        elif line.startswith("•") or line.startswith("-"):
            # Bullet point
            current_items.append({
                "type": "li",
                "text": line.lstrip("•- ").strip()
            })
        elif "|" in line or "—" in line:
            # Role line (Company | Title | Date format)
            current_items.append({
                "type": "role",
                "text": line
            })
        else:
            # Regular paragraph
            current_items.append({
                "type": "p",
                "text": line
            })
    
    # Add last section
    if current_section:
        sections.append({"title": current_section, "items": current_items})
    
    return {
        "name": name,
        "contact": contact,
        "sections": sections
    }


async def _evaluate_cv(
    cv_original: str,
    cv_optimizado: str,
    analysis: OfferAnalysis,
) -> tuple[EvaluationResult, LLMUsage]:
    """Stage 3: Evaluate and score both CVs.
    
    Returns:
        Tuple of (evaluation result, usage data)
    """
    prompt = PROMPT_EVALUAR_SCORE.format(
        cv_original=cv_original,
        cv_optimizado=cv_optimizado,
        keywords_excluyentes=", ".join(analysis.keywords_excluyentes),
        keywords_importantes=", ".join(analysis.keywords_importantes),
        habilidades_tecnicas=", ".join(analysis.habilidades_tecnicas),
    )
    
    response, usage = await call_llm(prompt)
    data = _parse_json_response(response)
    
    # Parse top_3_mejoras
    mejoras = []
    for m in data.get("top_3_mejoras", []):
        if isinstance(m, dict):
            mejoras.append(Mejora(
                mejora=m.get("mejora", ""),
                impacto=m.get("impacto", ""),
                ejemplo=m.get("ejemplo", ""),
            ))
        elif isinstance(m, str):
            mejoras.append(Mejora(mejora=m, impacto="", ejemplo=""))
    
    result = EvaluationResult(
        score_original=data.get("score_original", 0),
        score_optimizado=data.get("score_optimizado", 0),
        diferencia=data.get("diferencia", 0),
        nivel_original=data.get("nivel_original", "Bajo"),
        nivel_optimizado=data.get("nivel_optimizado", "Alto"),
        probabilidad_pasar_ats_antes=data.get("probabilidad_pasar_ats_antes", "0%"),
        probabilidad_pasar_ats_despues=data.get("probabilidad_pasar_ats_despues", "0%"),
        top_3_mejoras=mejoras,
        keywords_criticas_agregadas=data.get("keywords_criticas_agregadas", []),
        advertencia=data.get("advertencia"),
    )
    return result, usage


async def analyze_cv(
    cv_text: str,
    job_description: str,
    cargo: str | None = None,
    empresa: str | None = None,
) -> tuple[FullAnalysisResult, LLMUsage]:
    """
    Complete 3-stage pipeline:
    1. Analyze job offer
    2. Optimize CV with that analysis
    3. Score and explain improvements
    
    Returns:
        Tuple of (full analysis result, total LLM usage)
    """
    cargo = cargo or ""
    empresa = empresa or ""
    
    # Stage 1: Analyze offer
    analysis, usage1 = await _analyze_offer(job_description, cargo, empresa)
    
    # Stage 2: Optimize CV
    optimization, usage2 = await _optimize_cv(cv_text, analysis, cargo, empresa)
    
    # Stage 3: Evaluate
    evaluation, usage3 = await _evaluate_cv(cv_text, optimization.cv_optimizado, analysis)
    
    # Combine usage
    total_usage = usage1 + usage2 + usage3
    
    # Build result
    result = FullAnalysisResult(
        analisis_oferta=analysis,
        
        # FREE preview (conversion-focused)
        preview_gratuito={
            "score_original": evaluation.score_original,
            "score_optimizado": evaluation.score_optimizado,
            "diferencia": evaluation.diferencia,
            "probabilidad_antes": evaluation.probabilidad_pasar_ats_antes,
            "probabilidad_despues": evaluation.probabilidad_pasar_ats_despues,
            "top_3_mejoras": [
                {"mejora": m.mejora, "impacto": m.impacto, "ejemplo": m.ejemplo}
                for m in evaluation.top_3_mejoras
            ],
            "keywords_criticas": evaluation.keywords_criticas_agregadas,
            "advertencia": evaluation.advertencia,
        },
        
        # PAID content (unlocked after payment)
        contenido_pagado={
            "cv_optimizado": optimization.cv_optimizado,
            "cambios_detallados": optimization.cambios_realizados,
            "keywords_insertadas": optimization.keywords_insertadas,
            "metricas_agregadas": optimization.metricas_agregadas,
        },
        
        # CV optimizado - now structured format
        cv_optimizado=optimization.cv_optimizado,
        keywords_oferta=analysis.keywords_excluyentes + analysis.keywords_importantes,
        keywords_cv_original=optimization.keywords_existentes,
        keywords_agregadas=optimization.keywords_insertadas,
        score_ats_antes=evaluation.score_original,
        score_ats_despues=evaluation.score_optimizado,
        top_mejoras=[m.mejora for m in evaluation.top_3_mejoras],
    )
    
    return result, total_usage


async def analyze_cv_streaming(
    cv_text: str,
    job_description: str,
    cargo: str | None = None,
    empresa: str | None = None,
) -> AsyncGenerator[dict, None]:
    """Analyze CV with progress updates via SSE.
    
    Yields progress events and finally the result with LLM usage data.
    """
    # Accumulate usage across all stages
    total_usage = LLMUsage()
    
    try:
        # Stage 1: Analyzing offer
        yield {"type": "progress", "stage": "analyzing_offer", "progress": 10, "message": "Analizando la oferta laboral..."}
        
        analysis, usage1 = await _analyze_offer(job_description, cargo or "", empresa or "")
        total_usage = total_usage + usage1
        
        yield {"type": "progress", "stage": "analyzing_offer", "progress": 30, "message": f"Detectadas {len(analysis.keywords_excluyentes)} keywords críticas"}
        
        # Stage 2: Optimizing CV
        yield {"type": "progress", "stage": "optimizing", "progress": 40, "message": "Optimizando tu CV..."}
        
        optimization, usage2 = await _optimize_cv(cv_text, analysis, cargo or "", empresa or "")
        total_usage = total_usage + usage2
        
        yield {"type": "progress", "stage": "optimizing", "progress": 70, "message": f"Insertadas {len(optimization.keywords_insertadas)} keywords"}
        
        # Stage 3: Scoring
        yield {"type": "progress", "stage": "scoring", "progress": 80, "message": "Calculando score ATS..."}
        
        evaluation, usage3 = await _evaluate_cv(cv_text, optimization.cv_optimizado, analysis)
        total_usage = total_usage + usage3
        
        yield {"type": "progress", "stage": "scoring", "progress": 95, "message": "Generando reporte..."}
        
        # Build final result
        result = FullAnalysisResult(
            analisis_oferta=analysis,
            preview_gratuito={
                "score_original": evaluation.score_original,
                "score_optimizado": evaluation.score_optimizado,
                "diferencia": evaluation.diferencia,
                "probabilidad_antes": evaluation.probabilidad_pasar_ats_antes,
                "probabilidad_despues": evaluation.probabilidad_pasar_ats_despues,
                "top_3_mejoras": [
                    {"mejora": m.mejora, "impacto": m.impacto, "ejemplo": m.ejemplo}
                    for m in evaluation.top_3_mejoras
                ],
                "keywords_criticas": evaluation.keywords_criticas_agregadas,
                "advertencia": evaluation.advertencia,
            },
            contenido_pagado={
                "cv_optimizado": optimization.cv_optimizado,
                "cambios_detallados": optimization.cambios_realizados,
                "keywords_insertadas": optimization.keywords_insertadas,
                "metricas_agregadas": optimization.metricas_agregadas,
            },
            # CV optimizado - now structured format
            cv_optimizado=optimization.cv_optimizado,
            keywords_oferta=analysis.keywords_excluyentes + analysis.keywords_importantes,
            keywords_cv_original=optimization.keywords_existentes,
            keywords_agregadas=optimization.keywords_insertadas,
            score_ats_antes=evaluation.score_original,
            score_ats_despues=evaluation.score_optimizado,
            top_mejoras=[m.mejora for m in evaluation.top_3_mejoras],
        )
        
        # Log total usage
        logger.info(
            f"LLM pipeline complete: {total_usage.input_tokens} in, {total_usage.output_tokens} out, "
            f"${total_usage.cost_usd:.6f}, {total_usage.duration_ms}ms, model={total_usage.model}"
        )
        
        # Final result with usage data
        yield {
            "type": "result",
            "data": {
                # Legacy format
                "cv_optimizado": result.cv_optimizado,
                "keywords_oferta": result.keywords_oferta,
                "keywords_cv_original": result.keywords_cv_original,
                "keywords_agregadas": result.keywords_agregadas,
                "score_ats_antes": result.score_ats_antes,
                "score_ats_despues": result.score_ats_despues,
                "top_mejoras": result.top_mejoras,
                # New format
                "preview_gratuito": result.preview_gratuito,
                "contenido_pagado": result.contenido_pagado,
                # LLM usage data for cost tracking
                "llm_usage": {
                    "tokens_input": total_usage.input_tokens,
                    "tokens_output": total_usage.output_tokens,
                    "cost_usd": float(total_usage.cost_usd),
                    "duration_ms": total_usage.duration_ms,
                    "model": total_usage.model,
                },
            },
        }

    except LLMError as e:
        yield {"type": "error", "error": e.message, "code": e.code}
