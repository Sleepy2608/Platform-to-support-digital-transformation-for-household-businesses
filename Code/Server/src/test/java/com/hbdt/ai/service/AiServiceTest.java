package com.hbdt.ai.service;

import com.hbdt.ai.dto.AiExtraction;
import com.hbdt.ai.dto.AiParseOrderRequest;
import com.hbdt.ai.dto.AiTranscribeResponse;
import com.hbdt.common.exception.BadRequestException;
import com.hbdt.customer.dto.CustomerOptionResponse;
import com.hbdt.customer.service.CustomerService;
import com.hbdt.product.dto.PageResponse;
import com.hbdt.product.dto.ProductResponse;
import com.hbdt.product.dto.ProductUnitResponse;
import com.hbdt.product.service.BusinessContextService;
import com.hbdt.product.service.ProductService;
import com.hbdt.product.service.ProductUnitService;
import com.hbdt.pricing.dto.ResolvedPriceResponse;
import com.hbdt.pricing.service.ProductPricingService;
import com.hbdt.repository.AiOrderDraftRepository;
import com.hbdt.repository.UserRepository;
import com.hbdt.notification.service.NotificationService;
import com.hbdt.entity.User;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockMultipartFile;
import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AiServiceTest {
    @Mock AiExtractionClient client;
    @Mock BusinessContextService business;
    @Mock ProductService products;
    @Mock ProductUnitService units;
    @Mock ProductPricingService prices;
    @Mock CustomerService customers;
    @Mock AiOrderDraftRepository drafts;
    @Mock UserRepository users;
    @Mock NotificationService notifications;
    AiService service;
    private final AiParseOrderRequest request = new AiParseOrderRequest("Lấy 5 bao xi măng cho anh Ba, ghi nợ");

    @BeforeEach
    void setUp() {
        lenient().when(business.requireBusinessId("owner")).thenReturn(5L);
        lenient().when(users.findByUsername("owner")).thenReturn(java.util.Optional.of(
                User.builder().id(7L).businessId(5L).fullName("Chủ cửa hàng").build()));
        lenient().when(drafts.save(any())).thenAnswer(invocation -> {
            var draft = (com.hbdt.entity.AiOrderDraft) invocation.getArgument(0);
            draft.setId(99L);
            draft.setCreatedAt(java.time.LocalDateTime.now());
            return draft;
        });
        service = new AiService(client, business, products, units, prices, customers,
                drafts, users, notifications, new ObjectMapper());
    }

    @Test
    void usesAuthenticatedBusinessAndDatabasePricesForProposal() {
        when(client.extract(anyString())).thenReturn(extraction("DEBT", "anh Ba", 5));
        catalog(100);
        when(customers.searchOptions("owner", "Ba", 50))
                .thenReturn(List.of(new CustomerOptionResponse(7L, "KH7", "Ba", null, BigDecimal.ZERO)));
        var result = service.parseOrder("owner", request);
        assertTrue(result.readyToApply());
        assertEquals(7L, result.customer().id());
        assertEquals(new BigDecimal("85000"), result.items().getFirst().price().unitPrice());
        assertEquals(10L, result.items().getFirst().product().id());
        assertEquals(99L, result.draftId());
        assertEquals("PENDING", result.status());
        verify(notifications).notifyAiDraftCreated(5L, 7L, 99L, "Chủ cửa hàng");
        var inOrder = inOrder(business, client, products);
        inOrder.verify(business).requireBusinessId("owner");
        inOrder.verify(client).extract(request.text());
        inOrder.verify(products).search("owner", "xi măng", "ACTIVE", null, 0, 20, "createdAt", "desc");
    }

    @Test
    void rejectsMissingBusinessBeforeBillableRequest() {
        when(business.requireBusinessId("outsider")).thenThrow(new IllegalStateException("No business"));
        assertThrows(IllegalStateException.class, () -> service.parseOrder("outsider", request));
        verifyNoInteractions(client, products, units, prices, customers, drafts, users, notifications);
    }

    @Test
    void neverChoosesFirstOfMultipleProducts() {
        when(client.extract(anyString())).thenReturn(extraction("CASH", null, 5));
        when(products.search(anyString(), anyString(), anyString(), isNull(), anyInt(), anyInt(), anyString(), anyString()))
                .thenReturn(page(List.of(product(10L, "Xi măng Hà Tiên", 100), product(11L, "Xi măng Nghi Sơn", 100))));
        var result = service.parseOrder("owner", request);
        assertFalse(result.readyToApply());
        assertNull(result.items().getFirst().product());
        verifyNoInteractions(units, prices);
    }

    @Test
    void debtCannotUseAmbiguousCustomer() {
        when(client.extract(anyString())).thenReturn(extraction("DEBT", "anh Ba", 5));
        catalog(100);
        when(customers.searchOptions("owner", "Ba", 50)).thenReturn(List.of(
                new CustomerOptionResponse(7L, "KH7", "Ba", null, BigDecimal.ZERO),
                new CustomerOptionResponse(8L, "KH8", "Ba", null, BigDecimal.ZERO)));
        var result = service.parseOrder("owner", request);
        assertFalse(result.readyToApply());
        assertNull(result.customer());
    }

    @Test
    void matchesCustomerWhenAiOmitsAccentsAndSpaces() {
        when(client.extract(anyString())).thenReturn(extraction("CASH", "ngocthang", 5));
        catalog(100);
        when(customers.searchOptions("owner", "ngocthang", 50)).thenReturn(List.of());
        when(customers.searchOptions("owner", null, 50)).thenReturn(List.of(
                new CustomerOptionResponse(7L, "KH7", "Ngọc Thắng", null, BigDecimal.ZERO)));

        var result = service.parseOrder("owner", request);

        assertTrue(result.readyToApply());
        assertNotNull(result.customer());
        assertEquals(7L, result.customer().id());
    }

    @Test
    void marksUnknownCustomerForCreationWithoutBlockingProposal() {
        when(client.extract(anyString())).thenReturn(extraction("CASH", "chị Ngọc Mới", 5));
        catalog(100);
        when(customers.searchOptions("owner", "Ngọc Mới", 50)).thenReturn(List.of());
        when(customers.searchOptions("owner", null, 50)).thenReturn(List.of());

        var result = service.parseOrder("owner", request);

        assertTrue(result.readyToApply());
        assertNull(result.customer());
        assertTrue(result.customerNeedsCreation());
        assertEquals("Ngọc Mới", result.customerName());
    }

    @Test
    void doesNotReplaceAnExplicitMismatchedUnitWithBaseUnit() {
        when(client.extract(anyString())).thenReturn(new AiExtraction("CREATE_ORDER", null, "CASH",
                List.of(new AiExtraction.Item("xi măng", BigDecimal.ONE, "tạ")), List.of()));
        when(products.search(anyString(), anyString(), anyString(), isNull(), anyInt(), anyInt(), anyString(), anyString()))
                .thenReturn(page(List.of(product(10L, "Xi măng", 100))));
        when(units.getProductUnits("owner", 10L)).thenReturn(List.of(
                new ProductUnitResponse(2L, 10L, 3L, "Tấn", "TAN", BigDecimal.ONE, true, "ACTIVE")));
        var result = service.parseOrder("owner", request);
        assertFalse(result.readyToApply());
        assertNull(result.items().getFirst().price());
        verifyNoInteractions(prices);
    }

    @Test
    void missingSpokenUnitUsesConfiguredBaseUnitWithoutDuplicateWarning() {
        when(client.extract(anyString())).thenReturn(new AiExtraction("CREATE_ORDER", null, "CASH",
                List.of(new AiExtraction.Item("laptop", BigDecimal.ONE, null)),
                List.of("Thiếu đơn vị tính cho sản phẩm laptop")));
        when(products.search(anyString(), anyString(), anyString(), isNull(), anyInt(), anyInt(), anyString(), anyString()))
                .thenReturn(page(List.of(product(20L, "Laptop", 10))));
        when(units.getProductUnits("owner", 20L)).thenReturn(List.of(
                new ProductUnitResponse(4L, 20L, 3L, "Cái", "CAI", BigDecimal.ONE, true, "ACTIVE")));
        when(prices.resolve(eq("owner"), any())).thenReturn(new ResolvedPriceResponse(
                20L, 4L, 3L, "Cái", BigDecimal.ONE, BigDecimal.ONE, BigDecimal.ONE,
                new BigDecimal("10000000"), new BigDecimal("10000000"), 12L, "Giá hiện hành", false));

        var result = service.parseOrder("owner", new AiParseOrderRequest("Lấy 1 laptop, trả tiền mặt"));

        assertTrue(result.readyToApply());
        assertTrue(result.ambiguities().isEmpty());
        assertEquals("Cái", result.items().getFirst().price().unitName());
        verify(prices).resolve(eq("owner"), argThat(request -> request.unitId().equals(3L)));
    }

    @Test
    void combinedLinesCannotExceedAvailableStock() {
        var item = new AiExtraction.Item("xi măng", new BigDecimal("5"), "bao");
        when(client.extract(anyString())).thenReturn(new AiExtraction("CREATE_ORDER", null, "CASH",
                List.of(item, item), List.of()));
        catalog(8);
        var result = service.parseOrder("owner", request);
        assertFalse(result.readyToApply());
        assertTrue(result.ambiguities().stream().anyMatch(s -> s.contains("tồn kho")));
    }

    @Test
    void legalQuestionDoesNotCreateOrderOrSearchBusinessData() {
        when(client.extract(anyString())).thenReturn(new AiExtraction("OTHER", null, "UNKNOWN", List.of(), List.of()));
        var result = service.parseOrder("owner", new AiParseOrderRequest("Hộ kinh doanh cần lập sổ nào?"));
        assertFalse(result.readyToApply());
        assertTrue(result.items().isEmpty());
        verifyNoInteractions(products, units, prices, customers);
    }

    @Test
    void transcribeVoiceValidatesBusinessAudioAndForwardsToClient() {
        MockMultipartFile audio = new MockMultipartFile(
                "audio", "../clip/order.webm", "audio/webm;codecs=opus", "fake-audio-bytes".getBytes());
        when(client.transcribe(any(byte[].class), eq("order.webm"), eq("audio/webm"), eq("vi")))
                .thenReturn(new AiTranscribeResponse("Lấy 2 bao xi măng cho anh Ba", "vi", "stt"));

        var result = service.transcribeVoice("owner", audio, "vi-VN");

        assertEquals("Lấy 2 bao xi măng cho anh Ba", result.text());
        assertEquals("vi", result.language());
        verify(business).requireBusinessId("owner");
        verify(client).transcribe(any(byte[].class), eq("order.webm"), eq("audio/webm"), eq("vi"));
    }

    @Test
    void transcribeVoiceRejectsMissingBusinessEmptyOrInvalidAudio() {
        when(business.requireBusinessId("outsider")).thenThrow(new IllegalStateException("No business"));
        MockMultipartFile validAudio = new MockMultipartFile(
                "audio", "voice.webm", "audio/webm", "audio".getBytes());
        assertThrows(IllegalStateException.class, () -> service.transcribeVoice("outsider", validAudio, "vi"));

        MockMultipartFile emptyAudio = new MockMultipartFile("audio", "voice.webm", "audio/webm", new byte[0]);
        assertThrows(BadRequestException.class, () -> service.transcribeVoice("owner", emptyAudio, "vi"));

        MockMultipartFile textFile = new MockMultipartFile("audio", "notes.txt", "text/plain", "hello".getBytes());
        assertThrows(BadRequestException.class, () -> service.transcribeVoice("owner", textFile, "vi"));

        assertThrows(BadRequestException.class, () -> service.transcribeVoice("owner", validAudio, "en"));
        verifyNoInteractions(client);
    }

    private AiExtraction extraction(String payment, String customer, int quantity) {
        return new AiExtraction("CREATE_ORDER", customer, payment,
                List.of(new AiExtraction.Item("xi măng", BigDecimal.valueOf(quantity), "bao")), List.of());
    }

    private void catalog(int stock) {
        when(products.search(anyString(), anyString(), anyString(), isNull(), anyInt(), anyInt(), anyString(), anyString()))
                .thenReturn(page(List.of(product(10L, "Xi măng", stock))));
        when(units.getProductUnits("owner", 10L)).thenReturn(List.of(
                new ProductUnitResponse(2L, 10L, 3L, "Bao", "BAO", BigDecimal.ONE, true, "ACTIVE")));
        when(prices.resolve(eq("owner"), any())).thenReturn(new ResolvedPriceResponse(
                10L, 2L, 3L, "Bao", new BigDecimal("5"), BigDecimal.ONE, new BigDecimal("5"),
                new BigDecimal("85000"), new BigDecimal("425000"), 9L, "Giá hiện hành", false));
    }

    private ProductResponse product(Long id, String name, int stock) {
        return new ProductResponse(id, "SP" + id, name, null, null, 3L, "Bao", BigDecimal.ONE,
                3L, "Bao", 1L, "Nhóm thuế", null, List.of(), null, "ACTIVE", BigDecimal.valueOf(stock), null, null);
    }

    private PageResponse<ProductResponse> page(List<ProductResponse> values) {
        return new PageResponse<>(values, 0, 20, values.size(), 1, true, true);
    }
}
