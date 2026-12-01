package ma.darija.translator.api.dto;

/**
 * Result of a translation.
 *
 * @param originalText    the input text
 * @param translation     the Darija translation, in Arabic script
 * @param transliteration the same translation in Latin script ("Arabizi"), may be null
 * @param sourceLang      detected (or provided) source language
 * @param targetLang      always "Darija"
 * @param model           LLM model that produced the translation
 */
public record TranslationResponse(
        String originalText,
        String translation,
        String transliteration,
        String sourceLang,
        String targetLang,
        String model) {
}
