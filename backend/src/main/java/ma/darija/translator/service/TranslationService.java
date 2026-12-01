package ma.darija.translator.service;

import ma.darija.translator.api.dto.TranslationResponse;

/**
 * Translates text from any language into Moroccan Arabic (Darija).
 */
public interface TranslationService {

    /**
     * @param text       text to translate
     * @param sourceLang optional source language hint; {@code null}/"auto" means auto-detect
     */
    TranslationResponse translate(String text, String sourceLang);
}
