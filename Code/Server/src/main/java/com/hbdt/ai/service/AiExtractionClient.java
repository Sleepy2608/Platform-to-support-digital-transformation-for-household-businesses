package com.hbdt.ai.service;

import com.hbdt.ai.dto.AiExtraction;
import com.hbdt.ai.dto.AiBookkeepingDraftResponse;
import com.hbdt.ai.dto.AiTranscribeResponse;
import com.hbdt.common.exception.BadRequestException;
import java.time.Duration;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;

@Component
public class AiExtractionClient {
    private static final Logger log = LoggerFactory.getLogger(AiExtractionClient.class);

    public record AiHealthStatus(boolean configured, boolean sttConfigured) {}

    private final RestTemplate client;
    private final String serviceUrl;
    private final String apiSecret;

    public AiExtractionClient(RestTemplateBuilder builder,
            @Value("${ai.service.url:http://localhost:8000}") String serviceUrl,
            @Value("${ai.service.api-secret:}") String apiSecret,
            @Value("${ai.service.timeout-seconds:35}") int timeoutSeconds) {
        this.client = builder.setConnectTimeout(Duration.ofSeconds(3))
                .setReadTimeout(Duration.ofSeconds(timeoutSeconds)).build();
        this.serviceUrl = serviceUrl.replaceAll("/+$", "");
        this.apiSecret = apiSecret;
    }

    public AiExtraction extract(String text) {
        if (apiSecret.isBlank()) {
            throw new AiUnavailableException("Chưa cấu hình kết nối AI service. Vui lòng tạo đơn thủ công.");
        }
        try {
            AiExtraction result = client.postForObject(serviceUrl + "/api/v1/ai/parse-order",
                    new HttpEntity<>(Map.of("text", text), headers()), AiExtraction.class);
            if (result == null || result.items() == null || result.ambiguities() == null
                    || result.paymentType() == null || result.intent() == null) {
                throw new AiUnavailableException("Kết quả AI không hợp lệ. Vui lòng tạo đơn thủ công.");
            }
            return result;
        } catch (HttpStatusCodeException exception) {
            // Never log request text, provider body, or service credentials.
            String message = exception.getStatusCode().value() == 504
                    ? "AI phản hồi quá thời gian. Vui lòng thử lại hoặc tạo đơn thủ công."
                    : "AI chưa sẵn sàng. Kiểm tra cấu hình, quyền model và số dư dịch vụ AI; có thể tạo đơn thủ công.";
            throw new AiUnavailableException(message);
        } catch (RestClientException exception) {
            throw new AiUnavailableException("Không kết nối được AI service. Vui lòng tạo đơn thủ công.");
        }
    }

    public AiBookkeepingDraftResponse draftBookkeeping(Map<String, Object> report) {
        if (apiSecret.isBlank()) {
            throw new AiUnavailableException("Chưa cấu hình kết nối AI service.");
        }
        try {
            AiBookkeepingDraftResponse result = client.postForObject(
                    serviceUrl + "/api/v1/ai/draft-bookkeeping",
                    new HttpEntity<>(Map.of("report", report), headers()),
                    AiBookkeepingDraftResponse.class);
            if (result == null || result.summary() == null
                    || result.observations() == null || result.warnings() == null) {
                throw new AiUnavailableException("AI chưa tạo được nhận xét báo cáo hợp lệ.");
            }
            return result;
        } catch (HttpStatusCodeException exception) {
            throw new AiUnavailableException("AI chưa sẵn sàng để tạo nhận xét báo cáo.");
        } catch (RestClientException exception) {
            throw new AiUnavailableException("Không kết nối được AI service.");
        }
    }

    public AiTranscribeResponse transcribe(byte[] audioBytes, String filename, String contentType, String language) {
        if (apiSecret.isBlank()) {
            throw new AiUnavailableException("Chưa cấu hình kết nối dịch vụ chuyển giọng nói.");
        }
        String safeFilename = (filename == null || filename.isBlank()) ? "voice.webm" : filename;
        HttpHeaders fileHeaders = new HttpHeaders();
        try {
            fileHeaders.setContentType(contentType != null && !contentType.isBlank()
                    ? MediaType.parseMediaType(contentType)
                    : MediaType.APPLICATION_OCTET_STREAM);
        } catch (IllegalArgumentException ex) {
            log.debug("Invalid audio content type '{}', falling back to octet-stream", contentType);
            fileHeaders.setContentType(MediaType.APPLICATION_OCTET_STREAM);
        }
        ByteArrayResource resource = new ByteArrayResource(audioBytes) {
            @Override
            public String getFilename() {
                return safeFilename;
            }
        };
        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("audio", new HttpEntity<>(resource, fileHeaders));
        body.add("language", (language == null || language.isBlank()) ? "vi" : language);

        HttpHeaders requestHeaders = new HttpHeaders();
        requestHeaders.setContentType(MediaType.MULTIPART_FORM_DATA);
        requestHeaders.set("X-API-Secret", apiSecret);

        try {
            AiTranscribeResponse result = client.postForObject(
                    serviceUrl + "/api/v1/ai/transcribe",
                    new HttpEntity<>(body, requestHeaders),
                    AiTranscribeResponse.class);
            if (result == null || result.text() == null || result.text().isBlank()) {
                throw new BadRequestException(
                        "Không nghe rõ giọng nói trong bản ghi âm. Vui lòng nói rõ hơn hoặc nhập thủ công.");
            }
            return result;
        } catch (HttpStatusCodeException exception) {
            // Never log audio content, provider body, or service credentials.
            int status = exception.getStatusCode().value();
            if (status == 422) {
                throw new BadRequestException(
                        "Không nghe rõ giọng nói trong bản ghi âm. Vui lòng nói rõ hơn hoặc nhập thủ công.");
            }
            if (status == 413) {
                throw new BadRequestException("Bản ghi âm vượt quá giới hạn 5MB. Vui lòng ghi âm ngắn hơn.");
            }
            if (status == 400) {
                throw new BadRequestException("Định dạng âm thanh không được hỗ trợ hoặc bản ghi âm trống.");
            }
            String message = status == 504
                    ? "Dịch vụ chuyển giọng nói phản hồi quá thời gian. Vui lòng thử lại hoặc nhập thủ công."
                    : "Dịch vụ chuyển giọng nói chưa sẵn sàng. Bạn có thể dùng nhận dạng trình duyệt hoặc nhập thủ công.";
            throw new AiUnavailableException(message);
        } catch (RestClientException exception) {
            throw new AiUnavailableException(
                    "Không kết nối được dịch vụ chuyển giọng nói. Vui lòng thử lại hoặc nhập thủ công.");
        }
    }

    /**
     * Query /api/v1/ai/ready once to retrieve both LLM and STT readiness.
     * Falls back to /api/v1/ai/stt-ready only when /ready returns 503 (LLM unconfigured)
     * so standalone STT configurations still report accurately without extra calls on outages.
     */
    public AiHealthStatus checkHealth() {
        if (apiSecret.isBlank()) {
            return new AiHealthStatus(false, false);
        }
        try {
            var response = client.exchange(serviceUrl + "/api/v1/ai/ready",
                    org.springframework.http.HttpMethod.GET, new HttpEntity<>(headers()), Map.class);
            if (!response.getStatusCode().is2xxSuccessful()) {
                return new AiHealthStatus(false, false);
            }
            Object body = response.getBody();
            boolean sttConfigured = body instanceof Map<?, ?> map
                    && Boolean.TRUE.equals(map.get("stt_configured"));
            return new AiHealthStatus(true, sttConfigured);
        } catch (HttpStatusCodeException exception) {
            if (exception.getStatusCode().value() == 503) {
                return new AiHealthStatus(false, isSttConfigured());
            }
            return new AiHealthStatus(false, false);
        } catch (RestClientException exception) {
            return new AiHealthStatus(false, false);
        }
    }

    public boolean isConfigured() {
        if (apiSecret.isBlank()) return false;
        try {
            var response = client.exchange(serviceUrl + "/api/v1/ai/ready",
                    org.springframework.http.HttpMethod.GET, new HttpEntity<>(headers()), Map.class);
            return response.getStatusCode().is2xxSuccessful();
        } catch (RestClientException exception) {
            return false;
        }
    }

    public boolean isSttConfigured() {
        if (apiSecret.isBlank()) return false;
        try {
            var response = client.exchange(serviceUrl + "/api/v1/ai/stt-ready",
                    org.springframework.http.HttpMethod.GET, new HttpEntity<>(headers()), Map.class);
            return response.getStatusCode().is2xxSuccessful();
        } catch (RestClientException exception) {
            return false;
        }
    }

    private HttpHeaders headers() {
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        headers.set("X-API-Secret", apiSecret);
        return headers;
    }
}
