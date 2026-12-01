package ma.darija.translator.gemini;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Gemini API settings, bound from the {@code gemini.*} properties.
 *
 * @param apiKey      Google AI Studio API key (never exposed to clients)
 * @param model       Gemini model id, e.g. {@code gemini-2.5-flash}
 * @param baseUrl     base URL of the Generative Language API
 * @param temperature sampling temperature (low = more literal translation)
 * @param timeout     read timeout for a single generation call
 * @param ttsModel    Gemini text-to-speech model used for "read aloud"
 * @param ttsVoice    prebuilt Gemini voice name (e.g. Kore, Puck, Charon)
 */
@ConfigurationProperties("gemini")
public record GeminiProperties(
        String apiKey,
        @DefaultValue("gemini-2.5-flash") String model,
        @DefaultValue("https://generativelanguage.googleapis.com/v1beta") String baseUrl,
        @DefaultValue("0.3") double temperature,
        @DefaultValue("30s") Duration timeout,
        @DefaultValue("gemini-3.8-flash-tts") String ttsModel,
        @DefaultValue("Kore") String ttsVoice) {

    public boolean hasApiKey() {
        return apiKey != null && !apiKey.isBlank();
    }
}
