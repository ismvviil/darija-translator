package ma.darija.translator.security;

import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * Security settings, bound from {@code app.security.*}.
 *
 * @param username       Basic-auth username
 * @param password       Basic-auth password (plain text in config, BCrypt-hashed in memory)
 * @param allowedOrigins CORS origin patterns allowed to call the API from a browser
 */
@ConfigurationProperties("app.security")
public record ApiSecurityProperties(
        @DefaultValue("admin") String username,
        String password,
        @DefaultValue({"chrome-extension://*", "http://localhost:*", "http://127.0.0.1:*"}) List<String> allowedOrigins) {
}
