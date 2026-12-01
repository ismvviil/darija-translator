Create a SIMPLE, clean UML CLASS DIAGRAM for the backend of "Darija Translator", a Spring Boot REST
service that translates text to Moroccan Darija using Google Gemini.

Style: landscape, white background, large readable text, no crossing lines. Standard UML class boxes
(name / attributes / methods). No package frames. Use ONLY what is listed below; do not add classes,
attributes or methods.

=== CLASSES ===

«RestController» TranslatorResource        (highlight: this is the REST endpoint)
  + translate(request: TranslationRequest): TranslationResponse
  + translate(text: String, sourceLang: String): TranslationResponse
  + speech(request: SpeechRequest): ResponseEntity<byte[]>

«interface» TranslationService
  + translate(text: String, sourceLang: String): TranslationResponse

«interface» SpeechService
  + speak(text: String): byte[]

GeminiTranslationService
  + translate(text: String, sourceLang: String): TranslationResponse

GeminiSpeechService
  + speak(text: String): byte[]

GeminiClient
  + generate(systemInstruction: String, userText: String, responseSchema: Map): String
  + synthesize(prompt: String): byte[]

GeminiProperties
  + apiKey: String
  + model: String
  + ttsModel: String

TranslationRequest
  + text: String
  + sourceLang: String

TranslationResponse
  + originalText: String
  + translation: String
  + transliteration: String
  + sourceLang: String
  + targetLang: String
  + model: String

SpeechRequest
  + text: String

SecurityConfig
  ~ apiSecurity(...): SecurityFilterChain
  (add a short note: "HTTP Basic authentication on /api/**")

GlobalExceptionHandler
  (no members; add a short note: "turns errors into JSON error responses")

=== RELATIONSHIPS ===

Implements (dashed line, hollow triangle):
  GeminiTranslationService → TranslationService
  GeminiSpeechService → SpeechService

Association (solid line, open arrow):
  TranslatorResource → TranslationService
  TranslatorResource → SpeechService
  GeminiTranslationService → GeminiClient
  GeminiSpeechService → GeminiClient
  GeminiClient → GeminiProperties

Dependency (dashed line, open arrow):
  TranslatorResource ⇢ TranslationRequest
  TranslatorResource ⇢ TranslationResponse
  TranslatorResource ⇢ SpeechRequest

SecurityConfig and GlobalExceptionHandler have no lines: place them to the side, next to
TranslatorResource.

=== LAYOUT (top to bottom) ===
1. TranslatorResource, with the request/response classes beside it
2. The two interfaces
3. The two Gemini services
4. GeminiClient and GeminiProperties
