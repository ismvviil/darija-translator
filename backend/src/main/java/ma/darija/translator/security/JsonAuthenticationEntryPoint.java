package ma.darija.translator.security;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.AuthenticationEntryPoint;
import org.springframework.stereotype.Component;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import ma.darija.translator.api.ErrorResponse;
import tools.jackson.databind.json.JsonMapper;

/**
 * Returns a JSON 401 body instead of an empty response.
 * <p>
 * The {@code WWW-Authenticate} challenge is omitted for AJAX callers (header
 * {@code X-Requested-With: XMLHttpRequest}) so that browsers / the Chrome extension
 * don't pop up the native login dialog.
 */
@Component
public class JsonAuthenticationEntryPoint implements AuthenticationEntryPoint {

    private final JsonMapper jsonMapper;

    public JsonAuthenticationEntryPoint(JsonMapper jsonMapper) {
        this.jsonMapper = jsonMapper;
    }

    @Override
    public void commence(HttpServletRequest request, HttpServletResponse response,
            AuthenticationException authException) throws IOException {
        if (!"XMLHttpRequest".equalsIgnoreCase(request.getHeader("X-Requested-With"))) {
            response.setHeader(HttpHeaders.WWW_AUTHENTICATE, "Basic realm=\"Darija Translator\"");
        }
        response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        var body = ErrorResponse.of(401, "Unauthorized", "Valid Basic authentication credentials are required",
                request.getRequestURI());
        jsonMapper.writeValue(response.getOutputStream(), body);
    }
}
