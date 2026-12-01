# Darija Translator 🇲🇦

An **LLM-powered RESTful web service** that translates text from any language (English, French, Spanish…) into **Moroccan Arabic (Darija)** using Google **Gemini**, plus a set of client applications: a Chrome extension (side panel), a PHP web client, a Python client and a React Native mobile app.

> Mini Project 2 — LLM-powered RESTful Web Service (Pr. El Habib Nfaoui)

---

## Features

- `TranslatorResource` REST endpoint with a `translate()` business method
- Translation by **Google Gemini** (`gemini-2.5-flash` by default), returning:
  - Darija in **Arabic script**
  - a **Latin-script transliteration** ("Arabizi", e.g. `labas 3lik?`)
  - the **detected source language**
- Secured with **HTTP Basic authentication** (Spring Security)
- Uniform JSON error responses (400 / 401 / 429 / 502 / 503)
- Runs on an **embedded Tomcat** container (`mvn spring-boot:run`)
- Clients:
  - 🧩 **Chrome extension** (Manifest V3, `chrome.sidePanel`, right-click menu, auto-translate on selection, voice input, read aloud) — *in progress*
  - 🐘 **PHP** web client — *planned*
  - 🐍 **Python** CLI + Tkinter client — *planned*
  - 📱 **React Native** (Expo) mobile app — *planned*

## Architecture

```
 ┌──────────────────┐   ┌────────────┐   ┌──────────────┐   ┌──────────────────┐
 │ Chrome extension │   │ PHP client │   │ Python client│   │ React Native app │
 └────────┬─────────┘   └─────┬──────┘   └──────┬───────┘   └────────┬─────────┘
          │      HTTPS/JSON + Basic auth        │                    │
          └───────────────┬──────────────┬──────┴────────────────────┘
                          ▼              ▼
              ┌───────────────────────────────────────┐
              │  Spring Boot backend (embedded Tomcat)│
              │  SecurityConfig → TranslatorResource  │
              │  → GeminiTranslationService           │
              │  → GeminiClient                       │
              └───────────────────┬───────────────────┘
                                  │ REST (x-goog-api-key)
                                  ▼
                        ┌───────────────────┐
                        │  Google Gemini API│
                        └───────────────────┘
```

UML diagrams (class, deployment, sequence) — *coming soon in `docs/uml/`*.

## Tech stack

| Layer | Technology |
|-------|------------|
| Backend | Java 21, Spring Boot 4.2 (Spring MVC, Spring Security, Validation, Actuator), Maven |
| LLM | Google Gemini API (`generateContent`, structured JSON output) |
| Extension | Chrome Manifest V3, vanilla JS, Web Speech API |
| PHP client | PHP 8 + cURL |
| Python client | Python 3, `requests`, Tkinter |
| Mobile | React Native (Expo, TypeScript) |

## Repository layout

```
darija-translator/
├─ backend/            Spring Boot REST service (Maven)
├─ chrome-extension/   Chrome MV3 side-panel extension
├─ clients/php/        PHP web client
├─ clients/python/     Python CLI + GUI client
├─ mobile/             React Native (Expo) app
└─ docs/api/           Postman collection and .http request samples
```

## Getting started

### Prerequisites

- JDK 21+ and Maven 3.9+
- A Google AI Studio API key: <https://aistudio.google.com/apikey>

### 1. Configure secrets

Copy `.env.example` to `backend/.env` (git-ignored) and fill it in:

```env
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-2.5-flash   # optional
APP_USER=admin
APP_PASSWORD=change-me
```

Environment variables with the same names work too.

### 2. Run the backend

```bash
cd backend
mvn spring-boot:run        # starts on http://localhost:8080
mvn test                   # runs the test suite
```

## API reference

All `/api/**` endpoints require **HTTP Basic** authentication.

### `POST /api/translator/translate`

Request:

```json
{ "text": "Good morning, how are you today?", "sourceLang": "en" }
```

`sourceLang` is optional (omit or `"auto"` to auto-detect). `text` is required, max 5000 characters.

Response `200 OK`:

```json
{
  "originalText": "Good morning, how are you today?",
  "translation": "صباح الخير، لباس عليك اليوم؟",
  "transliteration": "Sba7 lkhir, labas 3lik lyoum?",
  "sourceLang": "en",
  "targetLang": "Darija",
  "model": "gemini-2.5-flash"
}
```

### `GET /api/translator/translate?text=...&sourceLang=...`

Same response; handy for quick tests.

### cURL examples

```bash
curl -u admin:change-me -X POST http://localhost:8080/api/translator/translate \
     -H "Content-Type: application/json" \
     -d '{"text":"Good morning, how are you today?"}'

curl -u admin:change-me "http://localhost:8080/api/translator/translate?text=Thank%20you"
```

### Errors

| Status | When |
|--------|------|
| 400 | Blank / too long text, malformed JSON, missing parameter |
| 401 | Missing or wrong credentials |
| 415 | Body is not `application/json` |
| 429 | Gemini quota exceeded |
| 502 | Gemini failed or was unreachable |
| 503 | `GEMINI_API_KEY` is not configured |

Error body example:

```json
{ "timestamp": "...", "status": 400, "error": "Bad Request",
  "message": "Invalid request", "path": "/api/translator/translate",
  "details": ["text: text must not be blank"] }
```

> Tip: clients can send `X-Requested-With: XMLHttpRequest` to receive a 401 without the
> `WWW-Authenticate` challenge (prevents the browser's native login pop-up).

### Testing with Postman / REST Client

- Postman: import `docs/api/darija-translator.postman_collection.json` and set the `user` / `password` variables.
- VS Code REST Client / IntelliJ: open `docs/api/requests.http`.

## Demo

🎥 Demo video — *coming soon*

## License

Academic project — for educational use.
