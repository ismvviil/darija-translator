package ma.darija.translator.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Body of {@code POST /api/translator/translate}.
 *
 * @param text       text to translate (any language)
 * @param sourceLang optional source language hint (e.g. "en", "fr"); "auto" or empty = auto-detect
 */
public record TranslationRequest(
        @NotBlank(message = "text must not be blank")
        @Size(max = TranslationRequest.MAX_LENGTH, message = "text must be at most " + TranslationRequest.MAX_LENGTH + " characters")
        String text,
        String sourceLang) {

    public static final int MAX_LENGTH = 5000;
}
