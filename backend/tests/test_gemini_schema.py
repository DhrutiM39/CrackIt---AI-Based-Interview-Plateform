import google.generativeai as genai
import pytest
from fastapi import HTTPException

from app.schemas.prep import GeneratedQuestionList
from app.schemas.resume import ResumeAnalysisResult
from app.services.gemini_service import (
    AnswerEvaluationAI,
    InterviewReportAI,
    LinkedInAnalysisAI,
    ProjectAnalysisAI,
    _gemini_response_schema,
    gemini_service,
)
from app.services.subject_ingestion.models import PreparationDataset


def test_response_schemas_use_gemini_supported_fields():
    models = [
        AnswerEvaluationAI,
        GeneratedQuestionList,
        InterviewReportAI,
        LinkedInAnalysisAI,
        PreparationDataset,
        ProjectAnalysisAI,
        ResumeAnalysisResult,
    ]

    for model in models:
        response_schema = _gemini_response_schema(model)
        generation_config = genai.types.GenerationConfig(
            response_mime_type="application/json",
            response_schema=response_schema,
        )

        assert generation_config.response_schema is not None
        assert "maximum" not in str(response_schema)
        assert "minimum" not in str(response_schema)


def test_gemini_quota_errors_are_not_retried_across_models(monkeypatch):
    class QuotaError(Exception):
        status_code = 429

        def __str__(self):
            return "request quota exceeded"

    calls = []

    class Model:
        def generate_content(self, *_args, **_kwargs):
            calls.append("called")
            raise QuotaError()

    monkeypatch.setattr(gemini_service, "_check_api_key", lambda: None)
    monkeypatch.setattr(gemini_service, "_sleep", lambda _seconds: None)
    monkeypatch.setattr("app.services.gemini_service.genai.GenerativeModel", lambda _name: Model())

    with pytest.raises(HTTPException) as error:
        gemini_service._call_gemini("prompt", GeneratedQuestionList, stop_on_quota=True)

    assert error.value.status_code == 429
    assert "quota" in error.value.detail.lower()
    assert len(calls) == 1
