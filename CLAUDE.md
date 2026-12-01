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
- `chrome-extension/` — MV3 side-panel extension (vanilla JS, no build step)
- `clients/php/`, `clients/python/` — simple API clients
- `mobile/` — Expo React Native app
- `docs/api/` — Postman collection, `requests.http`

## Commands

```bash
# backend (run from backend/)
mvn spring-boot:run      # http://localhost:8080, reads backend/.env
mvn test                 # unit + web slice tests (Gemini is mocked, no key needed)
```

## Configuration & secrets

- Secrets live in `backend/.env` (git-ignored), imported via `spring.config.import` in `application.yml`.
  Keys: `GEMINI_API_KEY`, `GEMINI_MODEL`, `APP_USER`, `APP_PASSWORD`. Template: `/.env.example`.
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

- On Windows PowerShell 5.1, `Set-Content -Encoding utf8` writes a BOM which breaks `javac` — edit files with the editor tools instead.
- Clients should send `X-Requested-With: XMLHttpRequest` so a 401 doesn't trigger the browser's Basic-auth pop-up.
- CORS allows `chrome-extension://*`, `http://localhost:*`, `http://127.0.0.1:*` (override with `app.security.allowed-origins`).
- Mobile: Android emulator reaches the host at `http://10.0.2.2:8080`; a real phone needs the PC's LAN IP.
