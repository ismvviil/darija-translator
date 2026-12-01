package ma.darija.translator.api;

import java.time.Duration;

import org.springframework.http.CacheControl;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import ma.darija.translator.api.dto.SpeechRequest;
import ma.darija.translator.api.dto.TranslationRequest;
import ma.darija.translator.api.dto.TranslationResponse;
import ma.darija.translator.service.SpeechService;
import ma.darija.translator.service.TranslationService;

/**
 * RESTful endpoint translating text into Moroccan Darija.
 * <p>
 * {@code POST /api/translator/translate} with a JSON body is the main entry point;
 * {@code GET /api/translator/translate?text=...} is provided for quick tests from a browser or cURL;
 * {@code POST /api/translator/speech} reads a Darija text aloud (WAV audio).
 */
@RestController
@RequestMapping(path = "/api/translator", produces = MediaType.APPLICATION_JSON_VALUE)
public class TranslatorResource {

    static final String AUDIO_WAV = "audio/wav";

    private final TranslationService translationService;
    private final SpeechService speechService;

    public TranslatorResource(TranslationService translationService, SpeechService speechService) {
        this.translationService = translationService;
        this.speechService = speechService;
    }

    /**
     * Text-to-speech: returns the given Darija text spoken aloud as a WAV file.
     * JSON is also listed as producible so error bodies can still be rendered.
     */
    @PostMapping(path = "/speech", consumes = MediaType.APPLICATION_JSON_VALUE,
            produces = {AUDIO_WAV, MediaType.APPLICATION_JSON_VALUE})
    public ResponseEntity<byte[]> speech(@Valid @RequestBody SpeechRequest request) {
        byte[] wav = speechService.speak(request.text());
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(AUDIO_WAV))
                .cacheControl(CacheControl.maxAge(Duration.ofHours(1)).cachePrivate())
                .body(wav);
    }

    /** Business method: translates the given text into Darija. */
    @PostMapping(path = "/translate", consumes = MediaType.APPLICATION_JSON_VALUE)
    public TranslationResponse translate(@Valid @RequestBody TranslationRequest request) {
        return translationService.translate(request.text(), request.sourceLang());
    }

    /** Convenience variant of {@link #translate(TranslationRequest)} using query parameters. */
    @GetMapping("/translate")
    public TranslationResponse translate(
            @RequestParam
            @NotBlank(message = "text must not be blank")
            @Size(max = TranslationRequest.MAX_LENGTH, message = "text must be at most " + TranslationRequest.MAX_LENGTH + " characters")
            String text,
            @RequestParam(required = false) String sourceLang) {
        return translationService.translate(text, sourceLang);
    }
}
