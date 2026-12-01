package ma.darija.translator.gemini;

import java.util.List;
import java.util.Map;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.fasterxml.jackson.annotation.JsonInclude;

/**
 * Minimal request/response shapes for the Gemini {@code generateContent} REST endpoint.
 * Only the fields this application needs are modelled.
 */
public final class GeminiModels {

    private GeminiModels() {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record GenerateContentRequest(
            Content systemInstruction,
            List<Content> contents,
            GenerationConfig generationConfig) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Content(String role, List<Part> parts) {

        public static Content user(String text) {
            return new Content("user", List.of(new Part(text)));
        }

        public static Content system(String text) {
            return new Content(null, List.of(new Part(text)));
        }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Part(String text, InlineData inlineData) {

        public Part(String text) {
            this(text, null);
        }
    }

    /** Binary payload (e.g. generated audio), base64-encoded. */
    @JsonIgnoreProperties(ignoreUnknown = true)
    public record InlineData(String mimeType, String data) {
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record GenerationConfig(
            Double temperature,
            String responseMimeType,
            Map<String, Object> responseSchema,
            List<String> responseModalities,
            SpeechConfig speechConfig) {

        public static GenerationConfig text(Double temperature, String responseMimeType,
                Map<String, Object> responseSchema) {
            return new GenerationConfig(temperature, responseMimeType, responseSchema, null, null);
        }

        public static GenerationConfig audio(String voiceName) {
            return new GenerationConfig(null, null, null, List.of("AUDIO"),
                    new SpeechConfig(new VoiceConfig(new PrebuiltVoiceConfig(voiceName))));
        }
    }

    public record SpeechConfig(VoiceConfig voiceConfig) {
    }

    public record VoiceConfig(PrebuiltVoiceConfig prebuiltVoiceConfig) {
    }

    public record PrebuiltVoiceConfig(String voiceName) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record GenerateContentResponse(List<Candidate> candidates, PromptFeedback promptFeedback) {

        /** Concatenated text of the first candidate, or {@code null} if there is none. */
        public String firstText() {
            if (candidates == null || candidates.isEmpty()) {
                return null;
            }
            Content content = candidates.getFirst().content();
            if (content == null || content.parts() == null) {
                return null;
            }
            StringBuilder sb = new StringBuilder();
            content.parts().forEach(p -> {
                if (p.text() != null) {
                    sb.append(p.text());
                }
            });
            return sb.isEmpty() ? null : sb.toString();
        }

        /** First inline binary part of the first candidate, or {@code null}. */
        public InlineData firstInlineData() {
            if (candidates == null || candidates.isEmpty()) {
                return null;
            }
            Content content = candidates.getFirst().content();
            if (content == null || content.parts() == null) {
                return null;
            }
            return content.parts().stream()
                    .map(Part::inlineData)
                    .filter(d -> d != null && d.data() != null)
                    .findFirst()
                    .orElse(null);
        }
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record Candidate(Content content, String finishReason) {
    }

    @JsonIgnoreProperties(ignoreUnknown = true)
    public record PromptFeedback(String blockReason) {
    }
}
