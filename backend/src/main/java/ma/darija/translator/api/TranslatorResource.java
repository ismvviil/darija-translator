package ma.darija.translator.api;

import org.springframework.http.MediaType;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import ma.darija.translator.api.dto.TranslationRequest;
import ma.darija.translator.api.dto.TranslationResponse;
import ma.darija.translator.service.TranslationService;

/**
 * RESTful endpoint translating text into Moroccan Darija.
 * <p>
 * {@code POST /api/translator/translate} with a JSON body is the main entry point;
 * {@code GET /api/translator/translate?text=...} is provided for quick tests from a browser or cURL.
 */
@RestController
@RequestMapping(path = "/api/translator", produces = MediaType.APPLICATION_JSON_VALUE)
@Validated
public class TranslatorResource {

    private final TranslationService translationService;

    public TranslatorResource(TranslationService translationService) {
        this.translationService = translationService;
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
