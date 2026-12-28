package com.hbdt.ai.service;

import com.hbdt.common.exception.BadRequestException;
import java.util.concurrent.atomic.AtomicReference;
import org.junit.jupiter.api.Test;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.*;
import static org.springframework.test.web.client.response.MockRestResponseCreators.*;

class AiExtractionClientTest {
    @Test
    void preservesSnakeCaseFieldsAcrossPythonAndJava() {
        AtomicReference<MockRestServiceServer> mockServer = new AtomicReference<>();
        var builder = new RestTemplateBuilder().additionalCustomizers(template ->
                mockServer.set(MockRestServiceServer.createServer(template)));
        var client = new AiExtractionClient(builder, "http://localhost:8000", "internal-secret", 35);
        mockServer.get().expect(requestTo("http://localhost:8000/api/v1/ai/parse-order"))
                .andExpect(method(HttpMethod.POST)).andExpect(header("X-API-Secret", "internal-secret"))
                .andExpect(content().json("{\"text\":\"Lấy 5 bao xi măng\"}"))
                .andRespond(withSuccess("""
                    {"intent":"CREATE_ORDER","customer_name":"anh Ba","payment_type":"DEBT",
                    "items":[{"product_name":"xi măng","quantity":"5","unit":"bao"}],"ambiguities":[]}
                    """, MediaType.APPLICATION_JSON));
        var result = client.extract("Lấy 5 bao xi măng");
        assertEquals("anh Ba", result.customerName());
        assertEquals("DEBT", result.paymentType());
        assertEquals("xi măng", result.items().getFirst().productName());
        mockServer.get().verify();
    }

    @Test
    void providerFailureNeverExposesRawBody() {
        AtomicReference<MockRestServiceServer> mockServer = new AtomicReference<>();
        var builder = new RestTemplateBuilder().additionalCustomizers(template ->
                mockServer.set(MockRestServiceServer.createServer(template)));
        var client = new AiExtractionClient(builder, "http://localhost:8000", "internal-secret", 35);
        mockServer.get().expect(requestTo("http://localhost:8000/api/v1/ai/parse-order"))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE).body("sensitive-provider-payload"));
        var error = assertThrows(AiUnavailableException.class, () -> client.extract("Lấy xi măng"));
        assertFalse(error.getMessage().contains("sensitive-provider-payload"));
        mockServer.get().verify();
    }

    @Test
    void transcribesMultipartAudioWithServiceSecret() {
        AtomicReference<MockRestServiceServer> mockServer = new AtomicReference<>();
        var builder = new RestTemplateBuilder().additionalCustomizers(template ->
                mockServer.set(MockRestServiceServer.createServer(template)));
        var client = new AiExtractionClient(builder, "http://localhost:8000", "internal-secret", 35);
        mockServer.get().expect(requestTo("http://localhost:8000/api/v1/ai/transcribe"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(header("X-API-Secret", "internal-secret"))
                .andRespond(withSuccess("""
                    {"text":"Lấy 5 bao xi măng cho anh Ba","language":"vi","provider":"stt"}
                    """, MediaType.APPLICATION_JSON));

        var result = client.transcribe("fake-audio".getBytes(), "voice.webm", "audio/webm", "vi");
        assertEquals("Lấy 5 bao xi măng cho anh Ba", result.text());
        assertEquals("vi", result.language());
        assertEquals("stt", result.provider());
        mockServer.get().verify();
    }

    @Test
    void transcribeMapsNoSpeechAndProviderErrorsWithoutLeakingBody() {
        AtomicReference<MockRestServiceServer> mockServer = new AtomicReference<>();
        var builder = new RestTemplateBuilder().additionalCustomizers(template ->
                mockServer.set(MockRestServiceServer.createServer(template)));
        var client = new AiExtractionClient(builder, "http://localhost:8000", "internal-secret", 35);
        mockServer.get().expect(requestTo("http://localhost:8000/api/v1/ai/transcribe"))
                .andRespond(withStatus(HttpStatus.UNPROCESSABLE_ENTITY).body("secret-provider-noise"));

        var noSpeech = assertThrows(BadRequestException.class,
                () -> client.transcribe("fake-audio".getBytes(), "voice.webm", "audio/webm", "vi"));
        assertFalse(noSpeech.getMessage().contains("secret-provider-noise"));

        mockServer.get().reset();
        mockServer.get().expect(requestTo("http://localhost:8000/api/v1/ai/transcribe"))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE).body("secret-provider-key"));
        var unavailable = assertThrows(AiUnavailableException.class,
                () -> client.transcribe("fake-audio".getBytes(), "voice.webm", "audio/webm", "vi"));
        assertFalse(unavailable.getMessage().contains("secret-provider-key"));
        mockServer.get().verify();
    }

    @Test
    void checksSttReadinessEndpoint() {
        AtomicReference<MockRestServiceServer> mockServer = new AtomicReference<>();
        var builder = new RestTemplateBuilder().additionalCustomizers(template ->
                mockServer.set(MockRestServiceServer.createServer(template)));
        var client = new AiExtractionClient(builder, "http://localhost:8000", "internal-secret", 35);
        mockServer.get().expect(requestTo("http://localhost:8000/api/v1/ai/stt-ready"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header("X-API-Secret", "internal-secret"))
                .andRespond(withSuccess("{\"status\":\"configured\"}", MediaType.APPLICATION_JSON));
        assertTrue(client.isSttConfigured());

        mockServer.get().reset();
        mockServer.get().expect(requestTo("http://localhost:8000/api/v1/ai/stt-ready"))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));
        assertFalse(client.isSttConfigured());
        mockServer.get().verify();
    }

    @Test
    void checkHealthReadsSttFlagFromSingleReadyCall() {
        AtomicReference<MockRestServiceServer> mockServer = new AtomicReference<>();
        var builder = new RestTemplateBuilder().additionalCustomizers(template ->
                mockServer.set(MockRestServiceServer.createServer(template)));
        var client = new AiExtractionClient(builder, "http://localhost:8000", "internal-secret", 35);

        mockServer.get().expect(requestTo("http://localhost:8000/api/v1/ai/ready"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header("X-API-Secret", "internal-secret"))
                .andRespond(withSuccess("{\"status\":\"configured\",\"stt_configured\":true}", MediaType.APPLICATION_JSON));
        var bothUp = client.checkHealth();
        assertTrue(bothUp.configured());
        assertTrue(bothUp.sttConfigured());
        mockServer.get().verify();

        mockServer.get().reset();
        mockServer.get().expect(requestTo("http://localhost:8000/api/v1/ai/ready"))
                .andRespond(withStatus(HttpStatus.SERVICE_UNAVAILABLE));
        mockServer.get().expect(requestTo("http://localhost:8000/api/v1/ai/stt-ready"))
                .andRespond(withSuccess("{\"status\":\"configured\"}", MediaType.APPLICATION_JSON));
        var sttOnly = client.checkHealth();
        assertFalse(sttOnly.configured());
        assertTrue(sttOnly.sttConfigured());
        mockServer.get().verify();
    }

    @Test
    void checkHealthDoesNotMakeSecondCallOnConnectionError() {
        AtomicReference<MockRestServiceServer> mockServer = new AtomicReference<>();
        var builder = new RestTemplateBuilder().additionalCustomizers(template ->
                mockServer.set(MockRestServiceServer.createServer(template)));
        var client = new AiExtractionClient(builder, "http://localhost:8000", "internal-secret", 35);

        mockServer.get().expect(requestTo("http://localhost:8000/api/v1/ai/ready"))
                .andRespond(withException(new java.io.IOException("connection refused")));
        var down = client.checkHealth();
        assertFalse(down.configured());
        assertFalse(down.sttConfigured());
        mockServer.get().verify();
    }
}
