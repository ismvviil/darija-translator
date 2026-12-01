package ma.darija.translator.gemini;

/**
 * Raised when no Gemini API key has been configured (GEMINI_API_KEY is missing).
 */
public class GeminiNotConfiguredException extends RuntimeException {

    public GeminiNotConfiguredException() {
        super("Translation service is not configured: GEMINI_API_KEY is missing");
    }
}
