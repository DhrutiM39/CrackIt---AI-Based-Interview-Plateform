from types import SimpleNamespace

import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from app.schemas.auth import SignupRequest
from app.services import auth_service


@pytest.mark.parametrize(
    ("password", "message"),
    [
        ("short1", "at least 8 characters"),
        ("password", "contain a number"),
        ("12345678", "contain a letter"),
    ],
)
def test_signup_rejects_passwords_that_do_not_meet_all_rules(password, message):
    with pytest.raises(ValidationError, match=message):
        SignupRequest(full_name="Test User", email="test@example.com", password=password)


def test_signup_accepts_password_with_length_letter_and_number():
    request = SignupRequest(
        full_name="Test User",
        email="test@example.com",
        password="interview123",
    )

    assert request.password == "interview123"


def test_signup_reports_profile_persistence_failure(monkeypatch, caplog):
    class Auth:
        @staticmethod
        def sign_up(_payload):
            return SimpleNamespace(
                user=SimpleNamespace(
                    id="user-1",
                    email="test@example.com",
                    user_metadata={"full_name": "Test User"},
                )
            )

    class FailingProfileQuery:
        @staticmethod
        def execute():
            raise RuntimeError("database unavailable")

    class Profiles:
        @staticmethod
        def upsert(_payload):
            return FailingProfileQuery()

    class Client:
        auth = Auth()

        @staticmethod
        def table(_name):
            return Profiles()

    monkeypatch.setattr(auth_service, "supabase", Client())

    with pytest.raises(HTTPException) as error:
        auth_service.AuthService.signup(
            SignupRequest(
                full_name="Test User",
                email="test@example.com",
                password="interview123",
            )
        )

    assert error.value.status_code == 500
    assert "profile could not be saved" in error.value.detail
    assert "database unavailable" in caplog.text


@pytest.mark.parametrize(
    ("profile_data", "expected_status", "expected_detail"),
    [
        ({"id": "user-1", "full_name": "Test User", "email": "test@example.com"}, None, None),
        (None, 404, "User profile not found."),
        ("raise", 500, "Unable to load user profile."),
    ],
)
def test_get_me_returns_profile_or_explicitly_reports_missing_or_failed_query(
    monkeypatch, profile_data, expected_status, expected_detail
):
    class Query:
        def select(self, _fields):
            return self

        def eq(self, _field, _value):
            return self

        def maybe_single(self):
            return self

        def execute(self):
            if profile_data == "raise":
                raise RuntimeError("database unavailable")
            return SimpleNamespace(data=profile_data)

    class Client:
        @staticmethod
        def table(_name):
            return Query()

    monkeypatch.setattr(auth_service, "supabase", Client())

    if expected_status is None:
        assert auth_service.AuthService.get_me("user-1") == profile_data
        return

    with pytest.raises(HTTPException) as error:
        auth_service.AuthService.get_me("user-1")

    assert error.value.status_code == expected_status
    assert error.value.detail == expected_detail
