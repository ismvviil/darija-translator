package ma.darija.translator.api;

import java.util.List;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.HttpMediaTypeNotSupportedException;
import org.springframework.web.HttpRequestMethodNotSupportedException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.method.annotation.HandlerMethodValidationException;

import jakarta.servlet.http.HttpServletRequest;
import ma.darija.translator.gemini.GeminiException;
import ma.darija.translator.gemini.GeminiNotConfiguredException;

/**
 * Maps exceptions to a uniform {@link ErrorResponse} JSON body.
 */
@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(MethodArgumentNotValidException.class)
    ResponseEntity<ErrorResponse> handleInvalidBody(MethodArgumentNotValidException e, HttpServletRequest req) {
        List<String> details = e.getBindingResult().getFieldErrors().stream()
                .map(fe -> fe.getField() + ": " + fe.getDefaultMessage())
                .toList();
        return build(HttpStatus.BAD_REQUEST, "Invalid request", req, details);
    }

    @ExceptionHandler(HandlerMethodValidationException.class)
    ResponseEntity<ErrorResponse> handleInvalidParams(HandlerMethodValidationException e, HttpServletRequest req) {
        List<String> details = e.getAllErrors().stream()
                .map(err -> err.getDefaultMessage())
                .toList();
        return build(HttpStatus.BAD_REQUEST, "Invalid request", req, details);
    }

    @ExceptionHandler(MissingServletRequestParameterException.class)
    ResponseEntity<ErrorResponse> handleMissingParam(MissingServletRequestParameterException e, HttpServletRequest req) {
        return build(HttpStatus.BAD_REQUEST, "Missing parameter '" + e.getParameterName() + "'", req, List.of());
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    ResponseEntity<ErrorResponse> handleUnreadable(HttpMessageNotReadableException e, HttpServletRequest req) {
        return build(HttpStatus.BAD_REQUEST, "Malformed JSON body", req, List.of());
    }

    @ExceptionHandler(HttpMediaTypeNotSupportedException.class)
    ResponseEntity<ErrorResponse> handleMediaType(HttpMediaTypeNotSupportedException e, HttpServletRequest req) {
        return build(HttpStatus.UNSUPPORTED_MEDIA_TYPE, "Content-Type must be application/json", req, List.of());
    }

    @ExceptionHandler(HttpRequestMethodNotSupportedException.class)
    ResponseEntity<ErrorResponse> handleMethod(HttpRequestMethodNotSupportedException e, HttpServletRequest req) {
        return build(HttpStatus.METHOD_NOT_ALLOWED, e.getMessage(), req, List.of());
    }

    @ExceptionHandler(GeminiNotConfiguredException.class)
    ResponseEntity<ErrorResponse> handleNotConfigured(GeminiNotConfiguredException e, HttpServletRequest req) {
        log.error(e.getMessage());
        return build(HttpStatus.SERVICE_UNAVAILABLE, e.getMessage(), req, List.of());
    }

    @ExceptionHandler(GeminiException.class)
    ResponseEntity<ErrorResponse> handleGemini(GeminiException e, HttpServletRequest req) {
        log.warn("Gemini call failed: {}", e.getMessage());
        if (e.getUpstreamStatus() == 429) {
            return build(HttpStatus.TOO_MANY_REQUESTS,
                    "The translation quota has been exceeded, please retry in a moment", req, List.of());
        }
        return build(HttpStatus.BAD_GATEWAY, "The translation service failed: " + e.getMessage(), req, List.of());
    }

    @ExceptionHandler(Exception.class)
    ResponseEntity<ErrorResponse> handleUnexpected(Exception e, HttpServletRequest req) {
        log.error("Unexpected error", e);
        return build(HttpStatus.INTERNAL_SERVER_ERROR, "Unexpected server error", req, List.of());
    }

    private static ResponseEntity<ErrorResponse> build(HttpStatus status, String message, HttpServletRequest req,
            List<String> details) {
        // Preset Content-Type: errors are always JSON, even when the client only accepts audio/wav.
        return ResponseEntity.status(status)
                .contentType(MediaType.APPLICATION_JSON)
                .body(ErrorResponse.of(status.value(), status.getReasonPhrase(), message, req.getRequestURI(), details));
    }
}
