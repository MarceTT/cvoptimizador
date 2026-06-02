"""Tests for LLM service.

Tests the LLM abstraction layer:
- Mock mode returns valid JSON
- JSON parsing with markdown cleanup
- Invalid JSON handling
- Missing API key handling
- AnalysisResult structure
"""

import json
import os
from unittest.mock import AsyncMock, patch

import pytest

from services.llm import (
    AnalysisResult,
    LLMError,
    LLMUsage,
    _parse_json_response,
    analyze_cv,
    call_llm,
    USE_MOCK,
)


class TestMockMode:
    """Tests for mock LLM mode."""

    @pytest.mark.asyncio
    async def test_mock_mode_returns_valid_json(self):
        """Mock mode should return valid JSON response."""
        # USE_MOCK should be true from conftest.py env vars
        result, usage = await call_llm("test prompt")
        
        # Should be valid JSON
        parsed = json.loads(result)
        assert isinstance(parsed, dict)
        
        # Should return usage
        assert isinstance(usage, LLMUsage)
        assert usage.model == "mock"

    @pytest.mark.asyncio
    async def test_mock_mode_offer_analysis_structure(self):
        """Mock mode should return offer analysis structure for offer prompt."""
        result, usage = await call_llm("OFERTA LABORAL A ANALIZAR: test")
        parsed = json.loads(result)
        
        assert "keywords_excluyentes" in parsed
        assert "keywords_importantes" in parsed
        assert "habilidades_tecnicas" in parsed
        assert isinstance(usage, LLMUsage)

    @pytest.mark.asyncio
    async def test_mock_mode_optimization_structure(self):
        """Mock mode should return optimization structure for CV prompt."""
        result, usage = await call_llm("TU TAREA: Reescribir el CV")
        parsed = json.loads(result)
        
        assert "cv_optimizado" in parsed
        assert "cambios_realizados" in parsed
        assert "keywords_insertadas" in parsed
        assert isinstance(usage, LLMUsage)

    @pytest.mark.asyncio
    async def test_mock_mode_scoring_structure(self):
        """Mock mode should return scoring structure for evaluation prompt."""
        result, usage = await call_llm("CV ORIGINAL: test CV OPTIMIZADO: test")
        parsed = json.loads(result)
        
        assert "score_original" in parsed
        assert "score_optimizado" in parsed
        assert "top_3_mejoras" in parsed
        assert isinstance(usage, LLMUsage)


class TestJSONParsing:
    """Tests for JSON response parsing."""

    def test_parse_clean_json(self):
        """Clean JSON should parse correctly."""
        json_str = '{"key": "value", "number": 42}'
        result = _parse_json_response(json_str)
        
        assert result == {"key": "value", "number": 42}

    def test_parse_json_with_markdown_code_block(self):
        """JSON wrapped in markdown code blocks should parse correctly."""
        json_str = '''```json
{"key": "value", "number": 42}
```'''
        result = _parse_json_response(json_str)
        
        assert result == {"key": "value", "number": 42}

    def test_parse_json_with_generic_code_block(self):
        """JSON wrapped in generic code blocks should parse correctly."""
        json_str = '''```
{"key": "value"}
```'''
        result = _parse_json_response(json_str)
        
        assert result == {"key": "value"}

    def test_parse_json_with_whitespace(self):
        """JSON with leading/trailing whitespace should parse correctly."""
        json_str = '''
        
        {"key": "value"}
        
        '''
        result = _parse_json_response(json_str)
        
        assert result == {"key": "value"}

    def test_parse_json_with_text_before(self):
        """JSON with text before it should be extracted and parsed."""
        json_str = 'Here is the result: {"key": "value"}'
        result = _parse_json_response(json_str)
        
        assert result == {"key": "value"}

    def test_parse_invalid_json_raises_error(self):
        """Invalid JSON should raise LLMError with parse_error code."""
        with pytest.raises(LLMError) as exc_info:
            _parse_json_response("not valid json at all")
        
        assert exc_info.value.code == "parse_error"

    def test_parse_truncated_json_raises_error(self):
        """Truncated JSON should raise LLMError."""
        with pytest.raises(LLMError) as exc_info:
            _parse_json_response('{"key": "value"')  # Missing closing brace
        
        assert exc_info.value.code == "parse_error"


class TestAnalyzeCV:
    """Tests for CV analysis function."""

    @pytest.mark.asyncio
    async def test_analyze_cv_returns_analysis_result(self, job_description: str):
        """analyze_cv should return AnalysisResult with all fields."""
        cv_text = """
        Juan Pérez - Desarrollador Frontend
        5 años de experiencia en React y TypeScript.
        Habilidades: React, JavaScript, CSS, HTML
        """
        
        result, usage = await analyze_cv(cv_text, job_description)
        
        assert isinstance(result, AnalysisResult)
        assert isinstance(result.cv_optimizado, dict)
        assert isinstance(result.keywords_oferta, list)
        assert isinstance(result.keywords_cv_original, list)
        assert isinstance(result.keywords_agregadas, list)
        assert isinstance(result.score_ats_antes, int)
        assert isinstance(result.score_ats_despues, int)
        assert isinstance(result.top_mejoras, list)
        
        # Should return combined usage from all 3 stages
        assert isinstance(usage, LLMUsage)
        assert usage.input_tokens > 0
        assert usage.output_tokens > 0

    @pytest.mark.asyncio
    async def test_analyze_cv_scores_are_valid(self, job_description: str):
        """ATS scores should be reasonable integers."""
        cv_text = "Desarrollador con experiencia en React y TypeScript."
        
        result, _usage = await analyze_cv(cv_text, job_description)
        
        assert 0 <= result.score_ats_antes <= 100
        assert 0 <= result.score_ats_despues <= 100

    @pytest.mark.asyncio
    async def test_analyze_cv_with_cargo_empresa(self, job_description: str):
        """analyze_cv should accept optional cargo and empresa."""
        cv_text = "Desarrollador con experiencia en React."
        
        result, usage = await analyze_cv(
            cv_text,
            job_description,
            cargo="Senior Frontend Developer",
            empresa="Tech Corp",
        )
        
        assert isinstance(result, AnalysisResult)
        assert isinstance(usage, LLMUsage)


class TestLLMErrorCodes:
    """Tests for LLM error handling."""

    @pytest.mark.asyncio
    async def test_missing_nvidia_key_raises_config_error(self):
        """Missing NVIDIA API key should raise config_error."""
        # Directly patch the module-level constant instead of reloading
        with patch("services.llm.NVIDIA_API_KEY", None):
            with patch("services.llm.USE_MOCK", False):
                # Import the function fresh
                from services.llm import _call_nvidia
                
                with pytest.raises(LLMError) as exc_info:
                    await _call_nvidia("test")
                
                assert exc_info.value.code == "config_error"

    @pytest.mark.asyncio
    async def test_missing_anthropic_key_raises_config_error(self):
        """Missing Anthropic API key should raise config_error."""
        with patch("services.llm.ANTHROPIC_API_KEY", None):
            with patch("services.llm.USE_MOCK", False):
                from services.llm import _call_anthropic
                
                with pytest.raises(LLMError) as exc_info:
                    await _call_anthropic("test")
                
                assert exc_info.value.code == "config_error"


class TestLLMErrorAttributes:
    """Tests for LLMError exception attributes."""

    def test_llm_error_has_message(self):
        """LLMError should have message attribute."""
        error = LLMError("Test message", "test_code")
        
        assert error.message == "Test message"
        assert str(error) == "Test message"

    def test_llm_error_has_code(self):
        """LLMError should have code attribute."""
        error = LLMError("Test message", "test_code")
        
        assert error.code == "test_code"

    def test_llm_error_retryable_default_false(self):
        """LLMError retryable should default to False."""
        error = LLMError("Test message", "test_code")
        
        assert error.retryable is False

    def test_llm_error_retryable_can_be_true(self):
        """LLMError retryable can be set to True."""
        error = LLMError("Test message", "test_code", retryable=True)
        
        assert error.retryable is True


class TestLLMUsage:
    """Tests for LLMUsage dataclass."""

    def test_llm_usage_cost_calculation(self):
        """LLMUsage should calculate cost based on model pricing."""
        usage = LLMUsage(
            input_tokens=1000,
            output_tokens=500,
            model="claude-sonnet-4-20250514",
            duration_ms=1000,
        )
        
        # Claude Sonnet 4: $3/M input, $15/M output
        # 1000 * 3 / 1M = 0.003
        # 500 * 15 / 1M = 0.0075
        # Total = 0.0105
        expected = 0.0105
        assert float(usage.cost_usd) == pytest.approx(expected, rel=1e-6)

    def test_llm_usage_addition(self):
        """LLMUsage should support addition to combine usage from multiple calls."""
        usage1 = LLMUsage(input_tokens=1000, output_tokens=500, model="claude-sonnet-4-20250514", duration_ms=1000)
        usage2 = LLMUsage(input_tokens=2000, output_tokens=1000, model="claude-sonnet-4-20250514", duration_ms=2000)
        
        combined = usage1 + usage2
        
        assert combined.input_tokens == 3000
        assert combined.output_tokens == 1500
        assert combined.duration_ms == 3000
        assert combined.model == "claude-sonnet-4-20250514"

    def test_llm_usage_unknown_model_uses_default_pricing(self):
        """Unknown model should use Claude Sonnet pricing as default."""
        usage = LLMUsage(
            input_tokens=1000,
            output_tokens=500,
            model="unknown-model",
            duration_ms=1000,
        )
        
        # Should use Claude Sonnet pricing as default
        expected = 0.0105
        assert float(usage.cost_usd) == pytest.approx(expected, rel=1e-6)


class TestAnalysisResultDataclass:
    """Tests for FullAnalysisResult dataclass structure."""

    def test_analysis_result_has_required_fields(self):
        """FullAnalysisResult should have all required fields."""
        from services.llm import FullAnalysisResult, OfferAnalysis
        
        result = FullAnalysisResult(
            analisis_oferta=OfferAnalysis(),
            preview_gratuito={"score_original": 47, "score_optimizado": 86},
            contenido_pagado={"cv_optimizado": "test cv"},
        )
        
        assert result.preview_gratuito["score_original"] == 47
        assert result.preview_gratuito["score_optimizado"] == 86
        assert result.contenido_pagado["cv_optimizado"] == "test cv"

    def test_analysis_result_legacy_fields(self):
        """FullAnalysisResult should have legacy fields for backward compatibility."""
        from services.llm import FullAnalysisResult, OfferAnalysis
        
        result = FullAnalysisResult(
            analisis_oferta=OfferAnalysis(),
            preview_gratuito={},
            contenido_pagado={},
            cv_optimizado={"perfil": "test"},
            keywords_oferta=["python", "django"],
            score_ats_antes=47,
            score_ats_despues=86,
        )
        
        assert result.cv_optimizado == {"perfil": "test"}
        assert result.keywords_oferta == ["python", "django"]
        assert result.score_ats_antes == 47
        assert result.score_ats_despues == 86
