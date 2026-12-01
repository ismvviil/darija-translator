"""Reusable client for the Darija Translator REST API (HTTP Basic auth)."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

import requests
from dotenv import load_dotenv

DEFAULT_API_URL = "http://localhost:8080"
MAX_LENGTH = 5000
SPEECH_MAX_LENGTH = 2000
TIMEOUT = (10, 70)  # (connect, read) seconds; speech generation can be slow


class TranslatorError(Exception):
    """Error returned by (or while reaching) the API. ``status`` is 0 if there was no answer."""

    def __init__(self, message: str, status: int = 0):
        super().__init__(message)
        self.status = status


@dataclass(frozen=True)
class Translation:
    original_text: str
    translation: str
    transliteration: str | None
    source_lang: str
    target_lang: str
    model: str


class DarijaTranslatorClient:
    def __init__(self, api_url: str, username: str, password: str,
                 session: requests.Session | None = None):
        if not password:
            raise TranslatorError(
                "No API password configured. Copy .env.example to .env and fill it in.")
        self.api_url = api_url.rstrip("/")
        self._session = session or requests.Session()
        self._session.auth = (username.encode("utf-8"), password.encode("utf-8"))

    @classmethod
    def from_env(cls) -> "DarijaTranslatorClient":
        """Reads TRANSLATOR_API_URL, APP_USER and APP_PASSWORD (environment, then .env)."""
        load_dotenv(Path(__file__).with_name(".env"))  # never overrides real env vars
        return cls(
            os.getenv("TRANSLATOR_API_URL") or DEFAULT_API_URL,
            os.getenv("APP_USER") or "admin",
            os.getenv("APP_PASSWORD") or "",
        )

    def translate(self, text: str, source_lang: str = "auto") -> Translation:
        """Calls ``POST /api/translator/translate``."""
        response = self._post("/api/translator/translate",
                              {"text": text, "sourceLang": source_lang}, "application/json")
        try:
            data = response.json()
            return Translation(
                original_text=data["originalText"],
                translation=data["translation"],
                transliteration=data.get("transliteration"),
                source_lang=data.get("sourceLang") or "auto",
                target_lang=data.get("targetLang") or "Darija",
                model=data.get("model") or "",
            )
        except (ValueError, KeyError, TypeError) as exc:
            raise TranslatorError("The server sent an unexpected answer.") from exc

    def speech(self, text: str) -> bytes:
        """Calls ``POST /api/translator/speech`` and returns WAV audio."""
        return self._post("/api/translator/speech", {"text": text},
                          "audio/wav, application/json").content

    def _post(self, path: str, payload: dict, accept: str) -> requests.Response:
        try:
            response = self._session.post(
                self.api_url + path,
                json=payload,
                headers={"Accept": accept},
                timeout=TIMEOUT,
                allow_redirects=False,
            )
        except requests.Timeout as exc:
            raise TranslatorError("The server took too long to answer.") from exc
        except requests.RequestException as exc:
            raise TranslatorError(
                f"Cannot reach the API at {self.api_url}. Is the backend running?") from exc
        if response.status_code != 200:
            raise TranslatorError(_error_message(response), response.status_code)
        return response


def _error_message(response: requests.Response) -> str:
    try:
        body = response.json()
        details = ", ".join(body.get("details") or [])
        message = body.get("message")
    except (ValueError, AttributeError, TypeError):
        details, message = "", None

    status = response.status_code
    if status == 400:
        return details or message or "Invalid text."
    known = {
        401: "Wrong API username or password. Check your .env file.",
        429: "Translation quota exceeded. Please wait a moment and retry.",
        502: "The translation engine (Gemini) failed. Please retry.",
        503: "The server has no Gemini API key configured.",
    }
    return known.get(status) or message or f"Server error (HTTP {status})."
