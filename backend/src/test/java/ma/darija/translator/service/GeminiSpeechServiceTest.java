package ma.darija.translator.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.client.ExpectedCount.once;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Arrays;
import java.util.Base64;

import org.junit.jupiter.api.Test;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

import ma.darija.translator.gemini.GeminiClient;
import ma.darija.translator.gemini.GeminiException;
import ma.darija.translator.gemini.GeminiProperties;

class GeminiSpeechServiceTest {

    private static final String BASE = "https://gemini.test/v1beta";
    private static final String TTS_ENDPOINT = BASE + "/models/tts-test:generateContent";

    private MockRestServiceServer server;

    private GeminiSpeechService service() {
        RestClient.Builder builder = RestClient.builder().baseUrl(BASE);
        server = MockRestServiceServer.bindTo(builder).build();
        var props = new GeminiProperties("k", "gemini-test", BASE, 0.3, Duration.ofSeconds(5), "tts-test", "Kore");
        return new GeminiSpeechService(new GeminiClient(builder.build(), props));
    }

    private static String audioAnswer(byte[] audio, String mimeType) {
        return """
                {"candidates":[{"content":{"parts":[{"inlineData":{"mimeType":"%s","data":"%s"}}]}}]}
                """.formatted(mimeType, Base64.getEncoder().encodeToString(audio));
    }

    @Test
    void wrapsRawPcmIntoWavAndCachesIt() {
        var service = service();
        byte[] pcm = new byte[480];
        Arrays.fill(pcm, (byte) 7);
        server.expect(once(), requestTo(TTS_ENDPOINT))
                .andExpect(jsonPath("$.generationConfig.responseModalities[0]").value("AUDIO"))
                .andExpect(jsonPath("$.generationConfig.speechConfig.voiceConfig.prebuiltVoiceConfig.voiceName")
                        .value("Kore"))
                .andRespond(withSuccess(audioAnswer(pcm, "audio/L16;codec=pcm;rate=24000"),
                        MediaType.APPLICATION_JSON));

        byte[] wav = service.speak("صباح الخير");
        byte[] again = service.speak("صباح الخير "); // same text after strip → cache hit, no 2nd call

        assertThat(new String(wav, 0, 4, StandardCharsets.US_ASCII)).isEqualTo("RIFF");
        assertThat(new String(wav, 8, 4, StandardCharsets.US_ASCII)).isEqualTo("WAVE");
        assertThat(wav).hasSize(44 + pcm.length);
        assertThat(again).isSameAs(wav);
        server.verify();
    }

    @Test
    void keepsWavReturnedByGemini() {
        var service = service();
        byte[] wav = new byte[64];
        System.arraycopy("RIFF".getBytes(), 0, wav, 0, 4);
        System.arraycopy("WAVE".getBytes(), 0, wav, 8, 4);
        server.expect(requestTo(TTS_ENDPOINT))
                .andRespond(withSuccess(audioAnswer(wav, "audio/wav"), MediaType.APPLICATION_JSON));

        assertThat(service.speak("hello")).isEqualTo(wav);
    }

    @Test
    void failsWhenGeminiReturnsNoAudio() {
        var service = service();
        server.expect(requestTo(TTS_ENDPOINT))
                .andRespond(withSuccess("{\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"oops\"}]}}]}",
                        MediaType.APPLICATION_JSON));

        assertThatThrownBy(() -> service.speak("hello"))
                .isInstanceOf(GeminiException.class)
                .hasMessageContaining("no audio");
    }
}
