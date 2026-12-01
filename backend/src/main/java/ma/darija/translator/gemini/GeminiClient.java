package ma.darija.translator.gemini;

import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;

import ma.darija.translator.gemini.GeminiModels.Content;
import ma.darija.translator.gemini.GeminiModels.GenerateContentRequest;
import ma.darija.translator.gemini.GeminiModels.GenerateContentResponse;
import ma.darija.translator.gemini.GeminiModels.GenerationConfig;

/**
 * Thin HTTP client for the Gemini {@code models/{model}:generateContent} endpoint.
 */
@Component
public class GeminiClient {

    private static final Logger log = LoggerFactory.getLogger(GeminiClient.class);

    private final RestClient restClient;
    private final GeminiProperties properties;

    public GeminiClient(RestClient geminiRestClient, GeminiProperties properties) {
        this.restClient = geminiRestClient;
        this.properties = properties;
    }

    /**
     * Sends one prompt to Gemini and returns the generated text.
     *
     * @param systemInstruction instructions describing the task
     * @param userText          the user input
     * @param responseSchema    optional JSON schema (Gemini OpenAPI subset) to force a JSON answer
     */
    public String generate(String systemInstruction, String userText, Map<String, Object> responseSchema) {
        if (!properties.hasApiKey()) {
            throw new GeminiNotConfiguredException();
        }

        var config = new GenerationConfig(
                properties.temperature(),
                responseSchema != null ? MediaType.APPLICATION_JSON_VALUE : null,
                responseSchema);
        var request = new GenerateContentRequest(
                Content.system(systemInstruction),
                List.of(Content.user(userText)),
                config);

        GenerateContentResponse response;
        try {
            response = restClient.post()
                    .uri("/models/{model}:generateContent", properties.model())
                    .header("x-goog-api-key", properties.apiKey())
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(request)
                    .retrieve()
                    .body(GenerateContentResponse.class);
        } catch (RestClientResponseException e) {
            log.warn("Gemini returned HTTP {}: {}", e.getStatusCode().value(), e.getResponseBodyAsString());
            throw new GeminiException("Gemini API error (HTTP " + e.getStatusCode().value() + ")",
                    e.getStatusCode().value());
        } catch (ResourceAccessException e) {
            throw new GeminiException("Could not reach the Gemini API", e);
        }

        if (response == null) {
            throw new GeminiException("Empty response from Gemini", 0);
        }
        if (response.promptFeedback() != null && response.promptFeedback().blockReason() != null) {
            throw new GeminiException("Gemini blocked the request: " + response.promptFeedback().blockReason(), 0);
        }
        String text = response.firstText();
        if (text == null || text.isBlank()) {
            throw new GeminiException("Gemini returned no text", 0);
        }
        return text;
    }

    public String model() {
        return properties.model();
    }
}
