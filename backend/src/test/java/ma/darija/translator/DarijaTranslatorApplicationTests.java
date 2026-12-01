package ma.darija.translator;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest(properties = {"app.security.password=test-password", "gemini.api-key=test-key"})
class DarijaTranslatorApplicationTests {

    @Test
    void contextLoads() {
    }
}
