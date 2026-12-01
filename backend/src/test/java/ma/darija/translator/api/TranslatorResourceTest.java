package ma.darija.translator.api;

import static org.hamcrest.Matchers.containsString;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.httpBasic;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import ma.darija.translator.api.dto.TranslationResponse;
import ma.darija.translator.gemini.GeminiException;
import ma.darija.translator.gemini.GeminiNotConfiguredException;
import ma.darija.translator.security.JsonAuthenticationEntryPoint;
import ma.darija.translator.security.SecurityConfig;
import ma.darija.translator.service.SpeechService;
import ma.darija.translator.service.TranslationService;

@WebMvcTest(controllers = TranslatorResource.class,
        properties = {"app.security.username=tester", "app.security.password=secret"})
@Import({SecurityConfig.class, JsonAuthenticationEntryPoint.class, GlobalExceptionHandler.class})
class TranslatorResourceTest {

    private static final String URL = "/api/translator/translate";

    @Autowired
    MockMvc mvc;

    @MockitoBean
    TranslationService translationService;

    @MockitoBean
    SpeechService speechService;

    private static TranslationResponse sample() {
        return new TranslationResponse("Good morning", "صباح الخير", "sba7 lkhir", "en", "Darija", "gemini-test");
    }

    @Test
    void rejectsRequestWithoutCredentials() throws Exception {
        mvc.perform(post(URL).contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"hi\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(header().string(HttpHeaders.WWW_AUTHENTICATE, containsString("Basic")))
                .andExpect(jsonPath("$.status").value(401));
        verifyNoInteractions(translationService);
    }

    @Test
    void omitsBasicChallengeForAjaxCallers() throws Exception {
        mvc.perform(post(URL).header("X-Requested-With", "XMLHttpRequest")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"hi\"}"))
                .andExpect(status().isUnauthorized())
                .andExpect(header().doesNotExist(HttpHeaders.WWW_AUTHENTICATE));
    }

    @Test
    void rejectsWrongPassword() throws Exception {
        mvc.perform(post(URL).with(httpBasic("tester", "wrong"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"hi\"}"))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void translatesWithPost() throws Exception {
        given(translationService.translate(eq("Good morning"), eq("en"))).willReturn(sample());

        mvc.perform(post(URL).with(httpBasic("tester", "secret"))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"text\":\"Good morning\",\"sourceLang\":\"en\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.translation").value("صباح الخير"))
                .andExpect(jsonPath("$.transliteration").value("sba7 lkhir"))
                .andExpect(jsonPath("$.targetLang").value("Darija"));
    }

    @Test
    void translatesWithGet() throws Exception {
        given(translationService.translate(eq("Good morning"), any())).willReturn(sample());

        mvc.perform(get(URL).param("text", "Good morning").with(httpBasic("tester", "secret")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.translation").value("صباح الخير"));
    }

    @Test
    void rejectsBlankTextInBody() throws Exception {
        mvc.perform(post(URL).with(httpBasic("tester", "secret"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"   \"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.details[0]").value(containsString("text")));
        verifyNoInteractions(translationService);
    }

    @Test
    void rejectsBlankTextInQuery() throws Exception {
        mvc.perform(get(URL).param("text", "").with(httpBasic("tester", "secret")))
                .andExpect(status().isBadRequest());
        verifyNoInteractions(translationService);
    }

    @Test
    void rejectsMalformedJson() throws Exception {
        mvc.perform(post(URL).with(httpBasic("tester", "secret"))
                        .contentType(MediaType.APPLICATION_JSON).content("{not json"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.message").value("Malformed JSON body"));
    }

    @Test
    void mapsGeminiFailureToBadGateway() throws Exception {
        given(translationService.translate(any(), any())).willThrow(new GeminiException("boom", 500));

        mvc.perform(post(URL).with(httpBasic("tester", "secret"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"hi\"}"))
                .andExpect(status().isBadGateway());
    }

    @Test
    void mapsGeminiQuotaToTooManyRequests() throws Exception {
        given(translationService.translate(any(), any())).willThrow(new GeminiException("quota", 429));

        mvc.perform(post(URL).with(httpBasic("tester", "secret"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"hi\"}"))
                .andExpect(status().isTooManyRequests());
    }

    @Test
    void allowsCorsPreflightFromExpoWeb() throws Exception {
        for (String url : new String[] {URL, "/api/translator/speech"}) {
            mvc.perform(options(url)
                            .header(HttpHeaders.ORIGIN, "http://localhost:8081")
                            .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                            .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS,
                                    "authorization,content-type,x-requested-with"))
                    .andExpect(status().isOk())
                    .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, "http://localhost:8081"));
        }
    }

    @Test
    void rejectsCorsPreflightFromUnknownOrigin() throws Exception {
        mvc.perform(options(URL)
                        .header(HttpHeaders.ORIGIN, "https://evil.example")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST"))
                .andExpect(status().isForbidden());
    }

    @Test
    void returnsSpeechAsWav() throws Exception {
        byte[] wav = "RIFF....WAVE".getBytes();
        given(speechService.speak("صباح الخير")).willReturn(wav);

        mvc.perform(post("/api/translator/speech").with(httpBasic("tester", "secret"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"صباح الخير\"}"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.CONTENT_TYPE, "audio/wav"))
                .andExpect(content().bytes(wav));
    }

    @Test
    void speechRequiresAuthentication() throws Exception {
        mvc.perform(post("/api/translator/speech")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"salam\"}"))
                .andExpect(status().isUnauthorized());
        verifyNoInteractions(speechService);
    }

    @Test
    void speechErrorsAreJson() throws Exception {
        mvc.perform(post("/api/translator/speech").with(httpBasic("tester", "secret"))
                        .accept("audio/wav")
                        .contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"\"}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400));

        given(speechService.speak(any())).willThrow(new GeminiException("tts down", 500));
        mvc.perform(post("/api/translator/speech").with(httpBasic("tester", "secret"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"salam\"}"))
                .andExpect(status().isBadGateway());
    }

    @Test
    void mapsMissingApiKeyToServiceUnavailable() throws Exception {
        given(translationService.translate(any(), any())).willThrow(new GeminiNotConfiguredException());

        mvc.perform(post(URL).with(httpBasic("tester", "secret"))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"text\":\"hi\"}"))
                .andExpect(status().isServiceUnavailable());
    }
}
