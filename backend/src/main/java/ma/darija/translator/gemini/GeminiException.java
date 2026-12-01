package ma.darija.translator.gemini;

/**
 * Raised when the Gemini API cannot produce a translation (network error, quota, bad key, blocked prompt...).
 */
public class GeminiException extends RuntimeException {

    private final int upstreamStatus;

    public GeminiException(String message, int upstreamStatus) {
        super(message);
        this.upstreamStatus = upstreamStatus;
    }

    public GeminiException(String message, Throwable cause) {
        super(message, cause);
        this.upstreamStatus = 0;
    }

    /** HTTP status returned by Gemini, or 0 if the call never got a response. */
    public int getUpstreamStatus() {
        return upstreamStatus;
    }
}
