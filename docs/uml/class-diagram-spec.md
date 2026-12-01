Create a UML CLASS DIAGRAM for the backend of "Darija Translator", a Java 21 / Spring Boot REST service
that translates text to Moroccan Darija with Google Gemini.

Output: one landscape diagram on a white background, readable when exported as an image.
Use standard UML 2 notation: three-compartment class boxes (name / attributes / operations),
visibility symbols (+ public, - private, ~ package-private), underline static members,
stereotypes in «guillemets». Group the classes in UML package frames. Use straight or orthogonal
connectors and avoid crossing lines. Add a small legend for the arrow types.
Use ONLY the classes, members and relationships listed below. Do not invent, rename or add any.

=== PACKAGE ma.darija.translator ===

«SpringBootApplication» DarijaTranslatorApplication
  + main(args: String[]) {static}

=== PACKAGE ma.darija.translator.api ===

«RestController» TranslatorResource        (route /api/translator; highlight this class as the entry point)
  ~ AUDIO_WAV: String = "audio/wav" {static}
  - translationService: TranslationService
  - speechService: SpeechService
  + translate(request: TranslationRequest): TranslationResponse        «POST /translate»
  + translate(text: String, sourceLang: String): TranslationResponse   «GET /translate»
  + speech(request: SpeechRequest): ResponseEntity<byte[]>            «POST /speech»

«RestControllerAdvice» GlobalExceptionHandler
  ~ handleInvalidBody(e, req): ResponseEntity<ErrorResponse>
  ~ handleInvalidParams(e, req): ResponseEntity<ErrorResponse>
  ~ handleMissingParam(e, req): ResponseEntity<ErrorResponse>
  ~ handleUnreadable(e, req): ResponseEntity<ErrorResponse>
  ~ handleMediaType(e, req): ResponseEntity<ErrorResponse>
  ~ handleMethod(e, req): ResponseEntity<ErrorResponse>
  ~ handleNotConfigured(e, req): ResponseEntity<ErrorResponse>
  ~ handleGemini(e, req): ResponseEntity<ErrorResponse>
  ~ handleUnexpected(e, req): ResponseEntity<ErrorResponse>

«record» ErrorResponse
  + timestamp: Instant
  + status: int
  + error: String
  + message: String
  + path: String
  + details: List<String>
  + of(status, error, message, path): ErrorResponse {static}
  + of(status, error, message, path, details): ErrorResponse {static}

=== PACKAGE ma.darija.translator.api.dto ===

«record» TranslationRequest
  + MAX_LENGTH: int = 5000 {static}
  + text: String
  + sourceLang: String

«record» TranslationResponse
  + originalText: String
  + translation: String
  + transliteration: String
  + sourceLang: String
  + targetLang: String
  + model: String

«record» SpeechRequest
  + MAX_LENGTH: int = 2000 {static}
  + text: String

=== PACKAGE ma.darija.translator.service ===

«interface» TranslationService
  + translate(text: String, sourceLang: String): TranslationResponse

«interface» SpeechService
  + speak(text: String): byte[]

«Service» GeminiTranslationService
  - geminiClient: GeminiClient
  - jsonMapper: JsonMapper
  + translate(text: String, sourceLang: String): TranslationResponse
  - parse(raw: String): GeminiTranslation

«record» GeminiTranslation        (nested inside GeminiTranslationService)
  + translation: String
  + transliteration: String
  + detectedSourceLanguage: String

«Service» GeminiSpeechService
  - geminiClient: GeminiClient
  - cache: Map<String, byte[]>      (LRU, 30 entries)
  + speak(text: String): byte[]

=== PACKAGE ma.darija.translator.gemini ===

«Component» GeminiClient
  - restClient: RestClient
  - properties: GeminiProperties
  + generate(systemInstruction: String, userText: String, responseSchema: Map<String,Object>): String
  + synthesize(prompt: String): byte[]
  + model(): String
  - call(model: String, request: GenerateContentRequest): GenerateContentResponse

«Configuration» GeminiConfig
  ~ geminiRestClient(builder: RestClient.Builder, properties: GeminiProperties): RestClient

«ConfigurationProperties, record» GeminiProperties
  + apiKey: String
  + model: String
  + baseUrl: String
  + temperature: double
  + timeout: Duration
  + ttsModel: String
  + ttsVoice: String
  + hasApiKey(): boolean

WavEncoder        «final», package-private
  ~ ensureWav(audio: byte[], mimeType: String): byte[] {static}
  ~ isRiff(data: byte[]): boolean {static}
  ~ wrapPcm16Mono(pcm: byte[], sampleRate: int): byte[] {static}

«record» GenerateContentRequest        (nested in GeminiModels)
  + systemInstruction: Content
  + contents: List<Content>
  + generationConfig: GenerationConfig

«record» GenerateContentResponse       (nested in GeminiModels)
  + candidates: List<Candidate>
  + promptFeedback: PromptFeedback
  + firstText(): String
  + firstInlineData(): InlineData

GeminiException
  - upstreamStatus: int
  + getUpstreamStatus(): int

GeminiNotConfiguredException

(The other small JSON records of GeminiModels, such as Content and Candidate, are intentionally not
drawn. Put a UML note saying so next to GenerateContentRequest.)

=== PACKAGE ma.darija.translator.security ===

«Configuration» SecurityConfig
  ~ apiSecurity(http: HttpSecurity, entryPoint: JsonAuthenticationEntryPoint): SecurityFilterChain
  ~ passwordEncoder(): PasswordEncoder
  ~ userDetailsService(props: ApiSecurityProperties, encoder: PasswordEncoder): UserDetailsService
  ~ corsConfigurationSource(props: ApiSecurityProperties): CorsConfigurationSource

«Component» JsonAuthenticationEntryPoint
  - jsonMapper: JsonMapper
  + commence(request, response, authException): void

«ConfigurationProperties, record» ApiSecurityProperties
  + username: String
  + password: String
  + allowedOrigins: List<String>

=== EXTERNAL TYPES (draw greyed out, name only) ===
«interface» AuthenticationEntryPoint (Spring Security)
RuntimeException (Java)
RestClient (Spring)

=== RELATIONSHIPS ===

Realization (dashed line, hollow triangle):
  GeminiTranslationService → TranslationService
  GeminiSpeechService → SpeechService
  JsonAuthenticationEntryPoint → AuthenticationEntryPoint

Generalization (solid line, hollow triangle):
  GeminiException → RuntimeException
  GeminiNotConfiguredException → RuntimeException

Association (solid line, open arrow, multiplicity 1):
  TranslatorResource → TranslationService
  TranslatorResource → SpeechService
  GeminiTranslationService → GeminiClient
  GeminiSpeechService → GeminiClient
  GeminiClient → GeminiProperties
  GeminiClient → RestClient

Nesting (circle-plus at the outer class):
  GeminiTranslationService contains GeminiTranslation

Dependency (dashed line, open arrow):
  TranslatorResource ⇢ TranslationRequest, TranslationResponse, SpeechRequest
  TranslationService ⇢ TranslationResponse
  GeminiTranslationService ⇢ TranslationResponse
  GeminiClient ⇢ GenerateContentRequest, GenerateContentResponse, WavEncoder
  GeminiClient ⇢ GeminiException «throws», GeminiNotConfiguredException «throws»
  GeminiConfig ⇢ GeminiProperties
  GeminiConfig ⇢ RestClient «creates»
  GlobalExceptionHandler ⇢ ErrorResponse, GeminiException, GeminiNotConfiguredException
  JsonAuthenticationEntryPoint ⇢ ErrorResponse
  SecurityConfig ⇢ JsonAuthenticationEntryPoint, ApiSecurityProperties

Layout: put security on the left, api in the top centre with dto beside it, service in the middle,
and gemini at the bottom.
