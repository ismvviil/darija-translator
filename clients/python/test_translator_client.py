"""Unit tests with a mocked HTTP session: python -m unittest"""

import unittest
from unittest.mock import MagicMock

import requests

from translator_client import DarijaTranslatorClient, TranslatorError


def fake_response(status, body=None, content=b""):
    response = MagicMock(status_code=status, content=content)
    if body is None:
        response.json.side_effect = ValueError("no JSON")
    else:
        response.json.return_value = body
    return response


def client_returning(response=None, error=None):
    session = MagicMock()
    session.post.return_value = response
    session.post.side_effect = error
    return DarijaTranslatorClient("http://api.test/", "user", "secret", session), session


class TranslatorClientTest(unittest.TestCase):
    def test_translate_parses_answer_and_sends_expected_request(self):
        client, session = client_returning(fake_response(200, {
            "originalText": "Hi", "translation": "سلام", "transliteration": "salam",
            "sourceLang": "en", "targetLang": "Darija", "model": "m"}))

        result = client.translate("Hi", "en")

        self.assertEqual(("سلام", "salam", "en"),
                         (result.translation, result.transliteration, result.source_lang))
        args, kwargs = session.post.call_args
        self.assertEqual("http://api.test/api/translator/translate", args[0])
        self.assertEqual({"text": "Hi", "sourceLang": "en"}, kwargs["json"])
        self.assertFalse(kwargs["allow_redirects"])
        self.assertEqual((b"user", b"secret"), session.auth)

    def test_speech_returns_audio_bytes(self):
        client, _ = client_returning(fake_response(200, content=b"RIFF"))
        self.assertEqual(b"RIFF", client.speech("سلام"))

    def test_http_errors_have_friendly_messages(self):
        cases = [(401, None, "username or password"), (429, None, "quota"),
                 (502, None, "Gemini"), (503, None, "API key"),
                 (400, {"details": ["text: must not be blank"]}, "must not be blank"),
                 (500, None, "HTTP 500")]
        for status, body, expected in cases:
            with self.subTest(status=status):
                client, _ = client_returning(fake_response(status, body))
                with self.assertRaises(TranslatorError) as ctx:
                    client.translate("x")
                self.assertEqual(status, ctx.exception.status)
                self.assertIn(expected, str(ctx.exception))

    def test_unreachable_server_and_timeout(self):
        for error, expected in [(requests.ConnectionError(), "Cannot reach"),
                                (requests.ReadTimeout(), "too long")]:
            with self.subTest(expected=expected):
                client, _ = client_returning(error=error)
                with self.assertRaisesRegex(TranslatorError, expected):
                    client.translate("x")

    def test_unexpected_answer(self):
        client, _ = client_returning(fake_response(200, {"foo": 1}))
        with self.assertRaisesRegex(TranslatorError, "unexpected"):
            client.translate("x")

    def test_password_is_required(self):
        with self.assertRaises(TranslatorError):
            DarijaTranslatorClient("http://api.test", "user", "")


if __name__ == "__main__":
    unittest.main()
