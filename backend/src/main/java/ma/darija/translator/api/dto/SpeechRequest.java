package ma.darija.translator.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Body of {@code POST /api/translator/speech}.
 *
 * @param text Darija text to read aloud
 */
public record SpeechRequest(
        @NotBlank(message = "text must not be blank")
        @Size(max = SpeechRequest.MAX_LENGTH, message = "text must be at most " + SpeechRequest.MAX_LENGTH + " characters")
        String text) {

    public static final int MAX_LENGTH = 2000;
}
