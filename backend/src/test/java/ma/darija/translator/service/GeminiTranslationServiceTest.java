package ma.darija.translator.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withStatus;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.time.Duration;

import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import ma.darija.translator.api.dto.TranslationResponse;
import ma.darija.translator.gemini.GeminiClient;
import ma.darija.translator.gemini.GeminiException;
import ma.darija.translator.gemini.GeminiNotConfiguredException;
import ma.darija.translator.gemini.GeminiProperties;
import tools.jackson.databind.json.JsonMapper;

class GeminiTranslationServiceTest {

    private static final String BASE = "https://gemini.test/v1beta";
    private static final String ENDPOINT = BASE + "/models/gemini-test:generateContent";

    private MockRestServiceServer server;

    private GeminiTranslationService serviceWithKey(String apiKey) {
        RestClient.Builder builder = RestClient.builder().baseUrl(BASE);
        server = MockRestServiceServer.bindTo(builder).build();
        var props = new GeminiProperties(apiKey, "gemini-test", BASE, 0.3, Duration.ofSeconds(5), "tts-test", "Kore");
        var client = new GeminiClient(builder.build(), props);
        return new GeminiTranslationService(client, JsonMapper.builder().build());
    }

    private static String geminiAnswer(String text) {
        String escaped = text.replace("\\", "\\\\").replace("\"", "\\\"");
        return """
                {"candidates":[{"content":{"role":"model","parts":[{"text":"%s"}]},"finishReason":"STOP"}]}
                """.formatted(escaped);
    }

    @Test
    void parsesStructuredGeminiAnswer() {
        var service = serviceWithKey("secret-key");
        server.expect(requestTo(ENDPOINT))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("x-goog-api-key", "secret-key"))
                .andExpect(jsonPath("$.contents[0].parts[0].text").value("Good morning"))
                .andExpect(jsonPath("$.systemInstruction.parts[0].text").exists())
                .andExpect(jsonPath("$.generationConfig.responseMimeType").value("application/json"))
                .andRespond(withSuccess(geminiAnswer(
                        "{\"translation\":\"صباح الخير\",\"transliteration\":\"sba7 lkhir\",\"detectedSourceLanguage\":\"en\"}"),
                        MediaType.APPLICATION_JSON));

        TranslationResponse result = service.translate("  Good morning ", null);

        assertThat(result.originalText()).isEqualTo("Good morning");
        assertThat(result.translation()).isEqualTo("صباح الخير");
        assertThat(result.transliteration()).isEqualTo("sba7 lkhir");
        assertThat(result.sourceLang()).isEqualTo("en");
        assertThat(result.targetLang()).isEqualTo("Darija");
        assertThat(result.model()).isEqualTo("gemini-test");
        server.verify();
    }

    @Test
    void passesSourceLanguageHintToGemini() {
        var service = serviceWithKey("k");
        server.expect(requestTo(ENDPOINT))
                .andExpect(jsonPath("$.contents[0].parts[0].text").value("Source language: fr\nText:\nBonjour"))
                .andRespond(withSuccess(geminiAnswer("{\"translation\":\"صباح الخير\"}"), MediaType.APPLICATION_JSON));

        TranslationResponse result = service.translate("Bonjour", "fr");

        assertThat(result.sourceLang()).isEqualTo("fr");
        assertThat(result.transliteration()).isNull();
    }

    @Test
    void fallsBackToRawTextWhenAnswerIsNotJson() {
        var service = serviceWithKey("k");
        server.expect(requestTo(ENDPOINT))
                .andRespond(withSuccess(geminiAnswer("لاباس عليك؟"), MediaType.APPLICATION_JSON));

        TranslationResponse result = service.translate("How are you?", "auto");

        assertThat(result.translation()).isEqualTo("لاباس عليك؟");
        assertThat(result.sourceLang()).isEqualTo("auto");
    }

    @Test
    void reportsQuotaErrors() {
        var service = serviceWithKey("k");
        server.expect(requestTo(ENDPOINT)).andRespond(withStatus(HttpStatus.TOO_MANY_REQUESTS));

        assertThatThrownBy(() -> service.translate("hi", null))
                .isInstanceOf(GeminiException.class)
                .extracting(e -> ((GeminiException) e).getUpstreamStatus())
                .isEqualTo(429);
    }

    @Test
    void reportsBlockedPrompts() {
        var service = serviceWithKey("k");
        server.expect(requestTo(ENDPOINT))
                .andRespond(withSuccess("{\"promptFeedback\":{\"blockReason\":\"SAFETY\"}}", MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> service.translate("hi", null))
                .isInstanceOf(GeminiException.class)
                .hasMessageContaining("SAFETY");
    }

    @Test
    void failsFastWithoutApiKey() {
        var service = serviceWithKey("  ");

        assertThatThrownBy(() -> service.translate("hi", null))
                .isInstanceOf(GeminiNotConfiguredException.class);
        server.verify();
    }
}
