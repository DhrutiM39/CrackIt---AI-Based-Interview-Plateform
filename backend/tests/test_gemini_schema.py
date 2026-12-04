from types import SimpleNamespace

from google import genai
from pydantic import BaseModel

from app.schemas.prep import GeneratedQuestionList
from app.schemas.resume import ResumeAnalysisResult
from app.services import gemini_service
from app.services.gemini_service import (
    AnswerEvaluationAI,
    InterviewReportAI,
    LinkedInAnalysisAI,
    ProjectAnalysisAI,
    _gemini_response_schema,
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
        generation_config = genai.types.GenerateContentConfig(
            response_mime_type="application/json",
            response_schema=response_schema,
        )

        assert generation_config.response_schema is not None
        assert "maximum" not in str(response_schema)
        assert "minimum" not in str(response_schema)


def test_gemini_service_uses_current_sdk_client_and_structured_config(monkeypatch):
    calls = []

    class FakeModels:
        @staticmethod
        def generate_content(**kwargs):
            calls.append(kwargs)
            return SimpleNamespace(text='{"answer":"ok"}')

    fake_client = SimpleNamespace(models=FakeModels())
    monkeypatch.setattr(gemini_service, "GEMINI_API_KEY", "test-api-key")
    monkeypatch.setattr(gemini_service, "GEMINI_MODEL", "test-model")
    monkeypatch.setattr(
        gemini_service.genai,
        "Client",
        lambda api_key: fake_client,
    )

    class ResponseSchema(BaseModel):
        answer: str

    result = gemini_service.GeminiService()._call_gemini("test prompt", ResponseSchema)

    assert result["data"] == {"answer": "ok"}
    assert calls[0]["model"] == "test-model"
    assert calls[0]["contents"] == "test prompt"
    assert isinstance(calls[0]["config"], genai.types.GenerateContentConfig)
