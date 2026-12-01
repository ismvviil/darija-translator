<p align="center">
  <img src="docs/logo/logo-1a-red.svg" alt="Darija Translator logo" width="96">
  <img src="docs/logo/logo-1b-blue.svg" alt="" width="64">
  <img src="docs/logo/logo-1c-green.svg" alt="" width="64">
</p>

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
- **Text-to-speech** endpoint: Darija read aloud by a Gemini TTS model (WAV audio)
- Secured with **HTTP Basic authentication** (Spring Security)
- Uniform JSON error responses (400 / 401 / 429 / 502 / 503)
- Runs on an **embedded Tomcat** container (`mvn spring-boot:run`)
- Clients:
  - 🧩 **Chrome extension** — Manifest V3 side panel (`chrome.sidePanel`), right-click menu,
    **live translation of selected text** (on-page bubble + side panel), **voice input**
    (voice-to-voice) and **read aloud**
  - 🐘 **PHP** web client — translate and read aloud; credentials stay on the PHP server
  - 🐍 **Python** client — command-line tool and Tkinter desktop app, with read aloud
  - 📱 **React Native** (Expo SDK 58) app — translation and read aloud, in the browser or Expo Go

## Architecture

```
 ┌──────────────────┐ ┌────────────┐ ┌───────────────┐ ┌──────────────────┐
 │ Chrome extension │ │ PHP client │ │ Python client │ │ React Native app │
 └────────┬─────────┘ └─────┬──────┘ └───────┬───────┘ └────────┬─────────┘
          └─────────────────┴────────┬───────┴──────────────────┘
                                     │ HTTP + Basic auth (JSON in; JSON or WAV out)
                                     ▼
                 ┌───────────────────────────────────────────┐
                 │  Spring Boot backend (embedded Tomcat)    │
                 │  SecurityConfig → TranslatorResource      │
                 │  → GeminiTranslationService (translate)   │
                 │  → GeminiSpeechService (read aloud)       │
                 │  → GeminiClient                           │
                 └─────────────────────┬─────────────────────┘
                                       │ HTTPS (x-goog-api-key)
                                       ▼
                             ┌───────────────────┐
                             │ Google Gemini API │
                             └───────────────────┘
```

## UML diagrams

Both diagrams are simplified to the main classes and nodes ([sources](docs/uml/)).

### Class diagram (backend)

![UML class diagram of the backend](docs/uml/class-diagram.png)

### Deployment diagram (server vs. clients)

![UML deployment diagram](docs/uml/deployment-diagram.png)

### Differences from the assignment

| Assignment | This project |
|------------|--------------|
| Jakarta RESTful Web Services (JAX-RS) | **Spring Boot** with Spring MVC (`@RestController`); the endpoint keeps the required names `TranslatorResource` / `translate()` |
| Jakarta Authentication | **Spring Security**, HTTP Basic authentication |

## Screenshots

The extension and PHP screenshots show real translations. The Python window and the mobile app
screenshots were taken with sample data.

| Chrome extension: side panel | Chrome extension: selection bubble |
|---|---|
| <img src="docs/screenshots/extension-side-panel.png" width="300" alt="Side panel"> | <img src="docs/screenshots/extension-bubble.png" width="420" alt="Translation bubble"> |

| PHP client | Python desktop client | React Native (Expo Web) |
|---|---|---|
| <img src="docs/screenshots/php-client.png" width="280" alt="PHP client"> | <img src="docs/screenshots/python-gui.png" width="280" alt="Python client"> | <img src="docs/screenshots/mobile-expo-web.png" width="240" alt="Mobile app in the browser"> |

## Tech stack

| Layer | Technology |
|-------|------------|
| Backend | Java 21, Spring Boot 4.2 (Spring MVC, Spring Security, Validation, Actuator), Maven |
| LLM | Google Gemini API (`generateContent`, structured JSON output) |
| Extension | Chrome Manifest V3 (side panel, context menu, content script, offscreen audio), vanilla JS, Web Speech API |
| PHP client | PHP 8.1+ (built-in HTTP streams; cURL used if available) |
| Python client | Python 3, `requests`, Tkinter |
| Mobile | React Native 0.88, Expo SDK 58 (+ Expo Web), TypeScript (`expo-audio`, `expo-secure-store`) |

## Repository layout

```
darija-translator/
├─ backend/            Spring Boot REST service (Maven)
├─ chrome-extension/   Chrome MV3 side-panel extension
├─ clients/php/        PHP web client
├─ clients/python/     Python CLI + GUI client
├─ mobile/             React Native (Expo) app
└─ docs/
   ├─ api/             Postman collection and .http request samples
   ├─ screenshots/     Client screenshots
   └─ uml/             Class and deployment diagrams
```

## Getting started

### Prerequisites

- JDK 21+ and Maven 3.9+
- A Google AI Studio API key: <https://aistudio.google.com/apikey>

### 1. Configure secrets

Copy `.env.example` to `backend/.env` (git-ignored) and fill it in:

```env
GEMINI_API_KEY=your-gemini-api-key
GEMINI_MODEL=gemini-2.5-flash          # optional
GEMINI_TTS_MODEL=gemini-3.8-flash-tts  # optional, read-aloud model
GEMINI_TTS_VOICE=Kore                  # optional, prebuilt Gemini voice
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

### 3. Install the Chrome extension

1. Open `chrome://extensions` and enable **Developer mode** (top-right).
2. Click **Load unpacked** and select the `chrome-extension/` folder.
3. The settings page opens: enter the API URL (`http://localhost:8080`), `APP_USER` and `APP_PASSWORD`,
   then click **Test connection** → **Save**.
4. Pin the extension (puzzle icon → 📌) and click it to open the side panel.

| Feature | How to use it |
|---------|---------------|
| Side panel | Click the toolbar icon; type or paste text, **Translate** (or Ctrl+Enter) |
| Context menu | Select text → right-click → **Translate "…" to Darija** → the side panel opens with the result |
| Live mode | Select any text on a page → a bubble shows the Darija translation; the open side panel follows along |
| Read aloud | 🔊 in the bubble or the side panel (Gemini TTS) |
| Voice input | 🎤 in the side panel (first time: allow the microphone in the tab that opens); the translation is read back — voice-to-voice |

### 4. Run the PHP client

Requires PHP 8.1+ (Windows: `winget install PHP.PHP.8.4`, then open a new terminal).
No extension is required for an `http://` API (an `https://` API needs `curl` or `openssl`).

```bash
cd clients/php
cp config.local.example.php config.local.php   # then set APP_USER / APP_PASSWORD
php -S localhost:8000 -t public                # open http://localhost:8000
```

The `TRANSLATOR_API_URL`, `APP_USER` and `APP_PASSWORD` environment variables override the file.
Only `public/` is served, so the config and API code are never exposed; forms are CSRF-protected and
read aloud goes through `speech.php`, so the browser never sees the API credentials.
The page itself has no login: keep it bound to `localhost`.

### 5. Run the Python client

Requires Python 3.10+ (Tkinter is included in the Windows installer).

```powershell
cd clients/python
python -m venv .venv
.\.venv\Scripts\Activate.ps1        # Linux/macOS: source .venv/bin/activate
pip install -r requirements.txt
copy .env.example .env              # then set APP_USER / APP_PASSWORD

python cli.py "Hello, how are you?"         # one-shot
python cli.py -s fr --speak "Bonne nuit"    # source language + read aloud
python cli.py -o hello.wav "Hello"          # save the audio
python cli.py                               # interactive mode
python gui.py                               # desktop window
python -m unittest                          # tests (no server needed)
```

Windows consoles don't shape or right-align Arabic text; use the transliteration line or the
desktop window. Stopping playback (**Stop** button) is supported on Windows only.

### 6. Run the mobile app (React Native + Expo)

One screen: type text, **Translate to Darija**, **Read aloud**. The same code runs in the browser
(Expo Web) and in Expo Go (Expo SDK 58). There is no voice input on mobile; use the Chrome extension.

#### In the browser (used for the demo)

Requires Node.js 22+. With the backend running:

```bash
cd mobile
npm install
npx expo start --web        # opens http://localhost:8081
```

On first launch, enter `APP_USER` / `APP_PASSWORD` in the settings panel (saved automatically), then
**Hide settings**. The default API URL is `http://localhost:8080`, and the backend's CORS settings
allow the Expo web origin (`http://localhost:8081`). In the browser the settings, password included,
are kept unencrypted in `localStorage` (on a phone they use secure storage).

`npm test` (API client with a fake `fetch`) and `npm run typecheck` need no server.

#### Optional: on an iPhone with Expo Go

1. PC and phone on the **same Wi-Fi**. On iOS, run `npx expo login` and sign in to Expo Go with the
   **same (free) Expo account**.
2. In **PowerShell as Administrator**, on a trusted network only (adjust `Wi-Fi` if needed):

   ```powershell
   Set-NetConnectionProfile -InterfaceAlias "Wi-Fi" -NetworkCategory Private
   New-NetFirewallRule -DisplayName "Darija backend 8080" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8080 -Profile Private -RemoteAddress LocalSubnet
   New-NetFirewallRule -DisplayName "Darija Expo 8081" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 8081 -Profile Private -RemoteAddress LocalSubnet
   # remove later: Remove-NetFirewallRule -DisplayName "Darija backend 8080", "Darija Expo 8081"
   ```

3. Run `npx expo start --lan` and scan the QR code with the Camera app.

On the phone, `localhost` would be the phone itself, so the app automatically uses the **PC's LAN
IP** instead. The API uses plain HTTP: the password is not encrypted on the network.

## Gemini free-tier limits

The free tier has small **per-day, per-model** request limits (observed in December 2026: 20/day for
`gemini-2.5-flash`, 10/day for `gemini-3.8-flash-tts`). When they are used up the API answers
**429** until the quota resets. Each translation and each new audio clip costs one request; repeated
ones are often served from a cache. The extension's live mode sends a request for each new text
selection, so turn it off when you don't need it. Check your limits at
<https://ai.dev/rate-limit>. The models can be changed with `GEMINI_MODEL` / `GEMINI_TTS_MODEL`;
for example, `GEMINI_MODEL=gemini-3.5-flash-lite` has its own quota and works for development.
(`gemini-2.5-flash-lite` is no longer available to new users.) Restart the backend after a change.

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

### `POST /api/translator/speech`

Reads Darija text aloud. Request `{ "text": "صباح الخير" }` (max 2000 characters) → `200 OK`,
`Content-Type: audio/wav`. Recently generated clips are cached server-side.

```bash
curl -u admin:change-me -X POST http://localhost:8080/api/translator/speech \
     -H "Content-Type: application/json" -d '{"text":"صباح الخير"}' -o speech.wav
```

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
| 405 | HTTP method not supported |
| 415 | Body is not `application/json` |
| 429 | Gemini quota exceeded |
| 502 | Gemini failed or was unreachable |
| 503 | `GEMINI_API_KEY` is not configured |
| 500 | Unexpected server error |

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
