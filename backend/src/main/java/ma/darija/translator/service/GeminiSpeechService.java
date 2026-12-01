package ma.darija.translator.service;

import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.Map;

import org.springframework.stereotype.Service;

import ma.darija.translator.gemini.GeminiClient;

/**
 * {@link SpeechService} backed by a Gemini TTS model.
 * <p>
 * Recently generated clips are kept in a small LRU cache: replaying the same translation
 * doesn't consume extra Gemini quota.
 */
@Service
public class GeminiSpeechService implements SpeechService {

    static final String STYLE_PROMPT =
            "Read the following Moroccan Darija text aloud with a natural, warm Moroccan accent:\n";

    private static final int CACHE_SIZE = 30;

    private final GeminiClient geminiClient;

    private final Map<String, byte[]> cache = Collections.synchronizedMap(
            new LinkedHashMap<>(16, 0.75f, true) {
                @Override
                protected boolean removeEldestEntry(Map.Entry<String, byte[]> eldest) {
                    return size() > CACHE_SIZE;
                }
            });

    public GeminiSpeechService(GeminiClient geminiClient) {
        this.geminiClient = geminiClient;
    }

    @Override
    public byte[] speak(String text) {
        String key = text.strip();
        byte[] cached = cache.get(key);
        if (cached != null) {
            return cached;
        }
        byte[] wav = geminiClient.synthesize(STYLE_PROMPT + key);
        cache.put(key, wav);
        return wav;
    }
}
