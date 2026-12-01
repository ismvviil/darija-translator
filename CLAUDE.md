# CLAUDE.md

Guidance for Claude Code (and other contributors) working in this repository.

## Project

LLM-powered REST service translating any language into Moroccan Darija via Google Gemini, plus clients
(Chrome MV3 extension, PHP, Python, React Native). Course project — the spec asked for Jakarta EE; we
deliberately use **Spring Boot + Spring MVC**, and **Spring Security HTTP Basic** in place of Jakarta Authentication.

## Repo map

- `backend/` — Spring Boot 4.2, Java 21, Maven. Package `ma.darija.translator`:
  - `api/` — `TranslatorResource` (REST endpoint, method `translate()`), `GlobalExceptionHandler`, `ErrorResponse`, `dto/`
  - `service/` — `TranslationService` + `GeminiTranslationService` (**the prompt and response schema live here**)
  - `gemini/` — `GeminiClient` (RestClient → `generateContent`), `GeminiProperties`, `GeminiConfig`, models/exceptions
  - `security/` — `SecurityConfig` (stateless Basic auth, CORS), `JsonAuthenticationEntryPoint`, `ApiSecurityProperties`
  - `TranslatorResource` also exposes `POST /api/translator/speech` → `GeminiSpeechService` (Gemini TTS, WAV, LRU cache);
    `WavEncoder` wraps raw PCM answers into WAV.
- `chrome-extension/` — MV3 extension (vanilla JS, ES modules, no build step):
  - `background.js` — service worker; **the only place that calls the API** (translate cache, history, TTS),
    context menu, publishes results to the panel via `chrome.storage.session` key `panelEvent`
  - `sidepanel/` — `sidepanel.js` (UI, exports `panel` hooks) + `voice.js` (mic STT, 🔊, auto-speak)
  - `content/content.js` — live selection → Shadow-DOM bubble (classic script, can't import modules)
  - `offscreen/` — plays TTS audio (immune to page CSP); `permission/mic.html` — one-time mic grant
  - `lib/` — `api.js` (REST client), `settings.js` (chrome.storage.local), `speech.js`, `theme.css`
- `clients/php/` — web client: `public/` is the only docroot (`index.php`, `speech.php` read-aloud proxy),
  `src/TranslatorClient.php` (cURL if loaded, else HTTP streams), `config.local.php` (git-ignored)
- `clients/python/` — `translator_client.py` (API class), `cli.py`, `gui.py` (Tkinter; network calls in a
  worker thread, UI only touched from the main thread), `audio.py` (winsound / afplay / aplay)
- `mobile/` — deliberately **minimal** Expo **SDK 58** app (one screen in `App.tsx`: translate + read aloud).
  Primary target is **Expo Web**; must stay Expo Go compatible (no custom native code). `src/api.ts`
  (pure TS, tested with Node — no native imports or non-erasable TS syntax), `src/settings.ts`
  (localStorage on web, SecureStore on phone; default URL `http://localhost:8080`, PC LAN IP on a phone),
  `src/readAloud.ts` (Gemini WAV: Blob URL on web, cache file on phone). No voice input, no extra
  features. Check APIs against installed types / SDK 58 docs; add packages with `npx expo install`.
- `docs/` — `api/` (Postman, `requests.http`), `screenshots/`, `uml/` (class + deployment diagram specs; update them
  when backend classes or the topology change)

## Commands

```bash
# backend (run from backend/)
mvn spring-boot:run      # http://localhost:8080, reads backend/.env
mvn test                 # unit + web slice tests (Gemini is mocked, no key needed)

# extension: no build. chrome://extensions → Developer mode → Load unpacked → chrome-extension/
# after editing: click ↻ on the extension card, then reload open tabs (content script)
node --check chrome-extension/background.js   # quick syntax check of any extension file

# PHP client (needs config.local.php or APP_USER/APP_PASSWORD env vars)
php -S localhost:8000 -t clients/php/public
php -l clients/php/public/index.php           # syntax check

# Python client (run from clients/python/, venv in .venv, config in .env)
python -m unittest                            # mocked, no server or quota needed
python cli.py "Hello"                         # live call

# mobile (run from mobile/)
npm test && npm run typecheck                 # fake fetch, no server or quota needed
npx expo-doctor
npx expo start --web                          # browser, http://localhost:8081
npx expo start --lan                          # optional: phone, ports 8080 + 8081 open
```

## Configuration & secrets

- Secrets live in `backend/.env` (git-ignored), imported via `spring.config.import` in `application.yml`.
  Keys: `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_TTS_MODEL`, `GEMINI_TTS_VOICE`, `APP_USER`, `APP_PASSWORD`. Template: `/.env.example`.
- The app refuses to start if `APP_PASSWORD` is empty. A missing `GEMINI_API_KEY` → 503 at request time.
- Never commit `.env`, `config.local.php`, or `requirements.pdf` (the course PDF is git-ignored on purpose).

## Conventions

- **Conventional Commits** (`feat(backend): …`, `fix(extension): …`, `docs: …`, `test: …`, `chore: …`),
  small and focused; push after each milestone.
- Scopes: `backend`, `extension`, `php-client`, `python-client`, `mobile`.
- Spring Boot 4 specifics: Jackson 3 (`tools.jackson.*`, annotations still `com.fasterxml.jackson.annotation`),
  `@WebMvcTest` is in `org.springframework.boot.webmvc.test.autoconfigure`, RestClient needs
  `spring-boot-starter-restclient`, `@MockitoBean` instead of `@MockBean`.
- Keep `README.md` in sync when endpoints, setup, or clients change.

## Gotchas

- **Gemini free tier is tiny** (seen 2026-12-01: 20 req/day `gemini-2.5-flash`, 10/day
  `gemini-3.8-flash-tts`). Don't spend it on tests: use mocks/stubs and ask before running live calls.
  Development uses `GEMINI_MODEL=gemini-3.5-flash-lite` in `backend/.env` (`gemini-2.5-flash-lite` returns
  404 for new users). **Switch back to `gemini-2.5-flash` before recording the demo.**

- On Windows PowerShell 5.1, `Set-Content -Encoding utf8` writes a BOM which breaks `javac` — edit files with the editor tools instead.
- On PowerShell 5.1, `git commit -m` with embedded double quotes is mangled — commit via Bash heredoc (`git commit -F -`).
- `chrome.sidePanel.open()` must be called synchronously in the user-gesture handler (before any `await`).
- Side panels can't show the mic permission prompt → `permission/mic.html` grants it once for the extension origin.
- On this machine a Windows Application Control policy blocks `php_curl.dll` and `php_openssl.dll`; don't
  work around the policy — the PHP client must keep working with HTTP streams only.
- This Windows machine has no Arabic system voice → read aloud relies on the backend Gemini TTS endpoint.
- Error responses always preset `Content-Type: application/json` (so `/speech` errors render even with `Accept: audio/wav`).
- Clients should send `X-Requested-With: XMLHttpRequest` so a 401 doesn't trigger the browser's Basic-auth pop-up.
- CORS allows `chrome-extension://*`, `http://localhost:*`, `http://127.0.0.1:*` (override with `app.security.allowed-origins`).
- Mobile: Android emulator reaches the host at `http://10.0.2.2:8080`; a real phone needs the PC's LAN IP.
