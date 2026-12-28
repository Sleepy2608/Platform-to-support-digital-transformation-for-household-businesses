package com.hbdt.ai.service;

import com.hbdt.ai.dto.AiExtraction;
import com.hbdt.ai.dto.AiParseOrderRequest;
import com.hbdt.ai.dto.AiParseOrderResponse;
import com.hbdt.ai.dto.AiDraftRejectRequest;
import com.hbdt.ai.dto.AiBookkeepingDraftResponse;
import com.hbdt.ai.dto.AiTranscribeResponse;
import com.hbdt.revenue.dto.BusinessOperationsReportResponse;
import com.hbdt.common.exception.BadRequestException;
import com.hbdt.common.exception.ResourceNotFoundException;
import com.hbdt.entity.AiOrderDraft;
import com.hbdt.entity.User;
import com.hbdt.customer.dto.CustomerOptionResponse;
import com.hbdt.customer.service.CustomerService;
import com.hbdt.product.dto.ProductResponse;
import com.hbdt.product.dto.ProductUnitResponse;
import com.hbdt.product.service.BusinessContextService;
import com.hbdt.product.service.ProductService;
import com.hbdt.product.service.ProductUnitService;
import com.hbdt.pricing.dto.ResolvePriceRequest;
import com.hbdt.pricing.dto.ResolvedPriceResponse;
import com.hbdt.pricing.service.ProductPricingService;
import com.hbdt.notification.service.NotificationService;
import com.hbdt.repository.AiOrderDraftRepository;
import com.hbdt.repository.UserRepository;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.math.BigDecimal;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

@Service
public class AiService {
    private static final long MAX_AUDIO_BYTES = 5L * 1024 * 1024;
    private static final Set<String> ALLOWED_AUDIO_MIME_TYPES = Set.of(
            "audio/webm", "audio/ogg", "audio/wav", "audio/x-wav", "audio/wave",
            "audio/mpeg", "audio/mp3", "audio/mp4", "audio/m4a", "audio/x-m4a",
            "audio/flac", "audio/aac");
    private static final Set<String> ALLOWED_AUDIO_EXTENSIONS = Set.of(
            ".webm", ".ogg", ".wav", ".mp3", ".mp4", ".m4a", ".flac", ".aac");

    private final AiExtractionClient extractionClient;
    private final BusinessContextService businessContext;
    private final ProductService productService;
    private final ProductUnitService unitService;
    private final ProductPricingService pricingService;
    private final CustomerService customerService;
    private final AiOrderDraftRepository draftRepository;
    private final UserRepository userRepository;
    private final NotificationService notificationService;
    private final ObjectMapper objectMapper;

    public AiService(AiExtractionClient extractionClient, BusinessContextService businessContext,
                     ProductService productService, ProductUnitService unitService,
                     ProductPricingService pricingService, CustomerService customerService,
                     AiOrderDraftRepository draftRepository, UserRepository userRepository,
                     NotificationService notificationService, ObjectMapper objectMapper) {
        this.extractionClient = extractionClient;
        this.businessContext = businessContext;
        this.productService = productService;
        this.unitService = unitService;
        this.pricingService = pricingService;
        this.customerService = customerService;
        this.draftRepository = draftRepository;
        this.userRepository = userRepository;
        this.notificationService = notificationService;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public AiParseOrderResponse parseOrder(String actor, AiParseOrderRequest request) {
        // Validate ownership before the paid API call. Never accept a tenant ID from the model/client.
        businessContext.requireBusinessId(actor);
        AiExtraction parsed = extractionClient.extract(request.text().trim());
        validateExtraction(parsed);
        List<String> issues = new ArrayList<>();
        parsed.ambiguities().stream()
                .filter(issue -> !isBackendValidatedItemFieldIssue(issue))
                .forEach(issues::add);
        if (!"CREATE_ORDER".equals(parsed.intent()) || parsed.items().isEmpty()) {
            issues.add("Chưa nhận được yêu cầu tạo đơn. Hãy nhập sản phẩm, số lượng và đơn vị tính.");
            return new AiParseOrderResponse(null, null, null, "bai", false, parsed.customerName(), null, false,
                    parsed.paymentType(), List.of(), issues, "Chưa tạo bản đề xuất đơn hàng.");
        }
        if ("UNKNOWN".equals(parsed.paymentType())) {
            issues.add("Chưa rõ cách thanh toán. Hãy nói rõ tiền mặt, chuyển khoản hoặc ghi nợ.");
        }
        CustomerResolution customerResolution = resolveCustomer(actor, parsed.customerName(), issues);
        CustomerOptionResponse customer = customerResolution.customer();
        if ("DEBT".equals(parsed.paymentType()) && customer == null
                && !customerResolution.needsCreation()) {
            issues.add("Ghi nợ cần xác định một khách hàng đã đăng ký.");
        }
        List<AiParseOrderResponse.Item> items = new ArrayList<>();
        Map<Long, BigDecimal> requestedStock = new HashMap<>();
        for (AiExtraction.Item item : parsed.items()) {
            AiParseOrderResponse.Item resolved = resolveItem(actor, item);
            items.add(resolved);
            issues.addAll(resolved.issues());
            if (resolved.price() != null) {
                requestedStock.merge(resolved.product().id(), resolved.price().baseQuantity(), BigDecimal::add);
            }
        }
        for (AiParseOrderResponse.Item item : items) {
            if (item.price() == null) continue;
            BigDecimal stock = item.product().quantityOnHand();
            if (stock == null || requestedStock.get(item.product().id()).compareTo(stock) > 0) {
                issues.add("Không đủ tồn kho cho tổng số lượng sản phẩm " + item.product().productName() + ".");
            }
        }
        List<String> uniqueIssues = issues.stream().distinct().toList();
        String proposedCustomerName = customerResolution.needsCreation()
                ? customerResolution.customerName() : parsed.customerName();
        AiParseOrderResponse proposal = new AiParseOrderResponse(null, "PENDING", null, "bai",
                uniqueIssues.isEmpty(), proposedCustomerName, customer,
                customerResolution.needsCreation(), parsed.paymentType(), items, uniqueIssues,
                "Đơn nháp đã được lưu. Kiểm tra thông tin và xác nhận tại giỏ hàng.");
        User user = requireUser(actor);
        AiOrderDraft draft = new AiOrderDraft();
        draft.setBusinessId(user.getBusinessId());
        draft.setCreatedBy(user.getId());
        draft.setStatus("PENDING");
        draft.setSourceText(request.text().trim());
        draft.setProposalJson(writeProposal(proposal));
        draft = draftRepository.save(draft);
        notificationService.notifyAiDraftCreated(user.getBusinessId(), user.getId(), draft.getId(), user.getFullName());
        return withDraftMetadata(proposal, draft);
    }

    @Transactional(readOnly = true)
    public List<AiParseOrderResponse> listDrafts(String actor) {
        Long businessId = businessContext.requireBusinessId(actor);
        return draftRepository.findTop50ByBusinessIdAndStatusOrderByCreatedAtDesc(businessId, "PENDING")
                .stream().map(this::readProposal).toList();
    }

    @Transactional
    public AiParseOrderResponse rejectDraft(String actor, Long draftId, AiDraftRejectRequest request) {
        User user = requireUser(actor);
        AiOrderDraft draft = draftRepository.findByIdAndBusinessId(draftId, user.getBusinessId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy đơn nháp AI"));
        if (!"PENDING".equals(draft.getStatus())) {
            throw new BadRequestException("Đơn nháp AI đã được xử lý trước đó");
        }
        draft.setStatus("REJECTED");
        draft.setRejectionReason(request.reason().trim());
        draft.setReviewedBy(user.getId());
        draft.setReviewedAt(java.time.LocalDateTime.now());
        return readProposal(draftRepository.save(draft));
    }

    private User requireUser(String actor) {
        businessContext.requireBusinessId(actor);
        return userRepository.findByUsername(actor)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản"));
    }

    private String writeProposal(AiParseOrderResponse proposal) {
        try {
            return objectMapper.writeValueAsString(proposal);
        } catch (JsonProcessingException error) {
            throw new AiUnavailableException("Không thể lưu đơn nháp AI.");
        }
    }

    private AiParseOrderResponse readProposal(AiOrderDraft draft) {
        try {
            return withDraftMetadata(objectMapper.readValue(draft.getProposalJson(), AiParseOrderResponse.class), draft);
        } catch (JsonProcessingException error) {
            throw new AiUnavailableException("Dữ liệu đơn nháp AI không hợp lệ.");
        }
    }

    private AiParseOrderResponse withDraftMetadata(AiParseOrderResponse p, AiOrderDraft draft) {
        return new AiParseOrderResponse(draft.getId(), draft.getStatus(), draft.getCreatedAt(),
                p.provider(), p.readyToApply(), p.customerName(), p.customer(), p.customerNeedsCreation(),
                p.paymentType(), p.items(), p.ambiguities(), p.message());
    }

    private AiParseOrderResponse.Item resolveItem(String actor, AiExtraction.Item item) {
        List<String> issues = new ArrayList<>();
        if (item.quantity() == null) issues.add("Thiếu số lượng cho " + item.productName() + ".");
        var candidates = productService.search(actor, item.productName(), "ACTIVE", null,
                0, 20, "createdAt", "desc");
        ProductResponse product = null;
        // A truncated result must not be treated as a unique match.
        if (candidates.totalElements() <= candidates.content().size()) {
            var exact = candidates.content().stream().filter(p ->
                    normalize(p.productName()).equals(normalize(item.productName()))
                    || normalize(p.productCode()).equals(normalize(item.productName()))).toList();
            if (exact.size() == 1) product = exact.getFirst();
            else if (candidates.totalElements() == 1) product = candidates.content().getFirst();
        }
        if (product == null) {
            String message = candidates.totalElements() == 0
                    ? "Không tìm thấy sản phẩm " + item.productName() + " trong cửa hàng."
                    : "Có nhiều sản phẩm phù hợp với " + item.productName() + ". Hãy nói rõ tên hoặc mã: "
                        + String.join(", ", candidates.content().stream().limit(5)
                            .map(p -> p.productName() + " (" + p.productCode() + ")").toList());
            issues.add(message);
            return new AiParseOrderResponse.Item(item.productName(), item.quantity(), item.unit(),
                    null, List.of(), null, issues);
        }
        List<ProductUnitResponse> units = unitService.getProductUnits(actor, product.id());
        var matchedUnits = item.unit() == null
                ? units.stream().filter(unit -> Boolean.TRUE.equals(unit.getBaseUnit())).toList()
                : units.stream()
                    .filter(u -> normalizeUnit(u.getUnitName()).equals(normalizeUnit(item.unit()))
                            || normalizeUnit(u.getUnitCode()).equals(normalizeUnit(item.unit())))
                    .toList();
        ResolvedPriceResponse price = null;
        if (matchedUnits.size() != 1) {
            if (item.unit() == null) {
                issues.add("Sản phẩm " + product.productName() + " chưa có một đơn vị cơ sở hợp lệ.");
            } else {
                issues.add("Đơn vị '" + item.unit() + "' chưa khớp với " + product.productName() + ".");
            }
        } else if (item.quantity() != null) {
            try {
                price = pricingService.resolve(actor, new ResolvePriceRequest(
                        product.id(), matchedUnits.getFirst().getUnitId(), item.quantity()));
            } catch (BadRequestException error) {
                issues.add(product.productName() + ": " + error.getMessage());
            }
        }
        return new AiParseOrderResponse.Item(item.productName(), item.quantity(), item.unit(),
                product, units, price, issues);
    }

    private CustomerResolution resolveCustomer(String actor, String name, List<String> issues) {
        if (name == null || name.isBlank()) return new CustomerResolution(null, false, null);
        // Remove only an address prefix, never parts inside a real name.
        String query = name.trim().replaceFirst("(?iu)^(anh|chị|ông|bà|bác|chú|cô|em)\\s+", "");
        List<CustomerOptionResponse> candidates = customerService.searchOptions(actor, query, 50);
        if (candidates.size() < 50) {
            var exact = candidates.stream().filter(c ->
                    sameCustomerName(c.customerName(), name, query)).toList();
            if (exact.size() == 1) return new CustomerResolution(exact.getFirst(), false, null);
            if (candidates.size() == 1) {
                return new CustomerResolution(candidates.getFirst(), false, null);
            }
        }
        // Speech/text input often omits accents and spaces ("ngocthang" vs "Ngọc Thắng").
        // Only use the fallback when the complete, bounded customer list has one exact compact match.
        if (candidates.isEmpty()) {
            List<CustomerOptionResponse> allCustomers = customerService.searchOptions(actor, null, 50);
            if (allCustomers.size() < 50) {
                var compactMatches = allCustomers.stream()
                        .filter(c -> sameCustomerName(c.customerName(), name, query))
                        .toList();
                if (compactMatches.size() == 1) {
                    return new CustomerResolution(compactMatches.getFirst(), false, null);
                }
                if (compactMatches.isEmpty()) {
                    return new CustomerResolution(null, true, query);
                }
                issues.add("Có nhiều khách hàng phù hợp với " + name + ". Hãy nhập tên đầy đủ.");
                return new CustomerResolution(null, false, null);
            }
        }
        issues.add(candidates.isEmpty()
                ? "Không tìm thấy khách hàng " + name + ". Hãy đăng ký hoặc nhập tên đầy đủ."
                : "Có nhiều khách hàng phù hợp với " + name + ". Hãy nhập tên đầy đủ.");
        return new CustomerResolution(null, false, null);
    }

    private record CustomerResolution(CustomerOptionResponse customer, boolean needsCreation,
                                      String customerName) {}

    private boolean sameCustomerName(String customerName, String spokenName, String query) {
        String normalizedCustomer = normalize(customerName);
        String normalizedSpoken = normalize(spokenName);
        String normalizedQuery = normalize(query);
        return normalizedCustomer.equals(normalizedSpoken)
                || normalizedCustomer.equals(normalizedQuery)
                || compact(normalizedCustomer).equals(compact(normalizedSpoken))
                || compact(normalizedCustomer).equals(compact(normalizedQuery));
    }

    private String compact(String value) {
        return value.replace(" ", "");
    }

    private void validateExtraction(AiExtraction parsed) {
        if (parsed == null || parsed.items() == null || parsed.ambiguities() == null
                || parsed.items().size() > 20 || parsed.ambiguities().size() > 20
                || !List.of("CREATE_ORDER", "OTHER").contains(parsed.intent() == null ? "" : parsed.intent())
                || !List.of("CASH", "TRANSFER", "DEBT", "UNKNOWN").contains(
                        parsed.paymentType() == null ? "" : parsed.paymentType())) {
            throw new AiUnavailableException("Kết quả AI không đúng cấu trúc yêu cầu.");
        }
        for (AiExtraction.Item item : parsed.items()) {
            if (item == null || item.productName() == null || item.productName().isBlank()
                    || item.productName().length() > 255 || (item.quantity() != null
                    && (item.quantity().signum() <= 0 || item.quantity().stripTrailingZeros().scale() > 3
                    || item.quantity().compareTo(new BigDecimal("999999999999999.999")) > 0))) {
                throw new AiUnavailableException("AI trả về sản phẩm hoặc số lượng không hợp lệ.");
            }
        }
    }

    private String normalize(String value) {
        if (value == null) return "";
        return Normalizer.normalize(value, Normalizer.Form.NFD).replaceAll("\\p{M}", "")
                .replace('đ', 'd').replace('Đ', 'D').toLowerCase(Locale.ROOT).trim().replaceAll("\\s+", " ");
    }

    private String normalizeUnit(String unit) {
        return switch (normalize(unit)) {
            case "kilogam", "ki lo gam", "can" -> "kg";
            case "l", "lit" -> "lit";
            default -> normalize(unit);
        };
    }

    private boolean isBackendValidatedItemFieldIssue(String issue) {
        String normalized = normalize(issue);
        boolean missingOrUnclear = normalized.contains("thieu")
                || normalized.contains("chua ro")
                || normalized.contains("khong ro")
                || normalized.contains("khong xac dinh");
        return missingOrUnclear
                && (normalized.contains("don vi") || normalized.contains("so luong"));
    }

    public AiExtractionClient.AiHealthStatus checkHealth() {
        return extractionClient.checkHealth();
    }

    public boolean isConfigured() {
        return extractionClient.isConfigured();
    }

    public boolean isSttConfigured() {
        return extractionClient.isSttConfigured();
    }

    public AiTranscribeResponse transcribeVoice(String actor, MultipartFile audio, String language) {
        // Validate ownership before calling the AI STT gateway.
        businessContext.requireBusinessId(actor);
        if (audio == null || audio.isEmpty()) {
            throw new BadRequestException("Vui lòng thu âm hoặc chọn file âm thanh trước khi chuyển đổi.");
        }
        if (audio.getSize() > MAX_AUDIO_BYTES) {
            throw new BadRequestException("Bản ghi âm vượt quá giới hạn 5MB. Vui lòng ghi âm ngắn hơn.");
        }
        String rawContentType = audio.getContentType();
        String baseMimeType = rawContentType == null ? ""
                : rawContentType.split(";", 2)[0].trim().toLowerCase(Locale.ROOT);
        String safeFilename = sanitizeAudioFilename(audio.getOriginalFilename());
        String extension = extractExtension(safeFilename);

        boolean validMime = ALLOWED_AUDIO_MIME_TYPES.contains(baseMimeType);
        boolean validExtensionFallback = (baseMimeType.isEmpty() || "application/octet-stream".equals(baseMimeType))
                && ALLOWED_AUDIO_EXTENSIONS.contains(extension);
        if (!validMime && !validExtensionFallback) {
            throw new BadRequestException(
                    "Định dạng âm thanh không được hỗ trợ. Hỗ trợ: webm, ogg, wav, mp3, m4a, mp4, flac, aac.");
        }

        String normalizedLang = normalizeVoiceLanguage(language);
        byte[] audioBytes;
        try {
            audioBytes = audio.getBytes();
        } catch (IOException error) {
            throw new BadRequestException("Không thể đọc dữ liệu bản ghi âm. Vui lòng thử lại.");
        }
        if (audioBytes.length == 0) {
            throw new BadRequestException("Bản ghi âm trống. Vui lòng thử ghi âm lại.");
        }
        if (audioBytes.length > MAX_AUDIO_BYTES) {
            throw new BadRequestException("Bản ghi âm vượt quá giới hạn 5MB. Vui lòng ghi âm ngắn hơn.");
        }
        return extractionClient.transcribe(audioBytes, safeFilename, baseMimeType, normalizedLang);
    }

    private String sanitizeAudioFilename(String filename) {
        if (filename == null || filename.isBlank()) return "voice.webm";
        String cleaned = filename.replace('\\', '/');
        int slash = cleaned.lastIndexOf('/');
        String base = slash >= 0 ? cleaned.substring(slash + 1) : cleaned;
        base = base.trim();
        return base.isEmpty() ? "voice.webm" : base;
    }

    private String extractExtension(String filename) {
        int dot = filename.lastIndexOf('.');
        return dot >= 0 ? filename.substring(dot).toLowerCase(Locale.ROOT) : "";
    }

    private String normalizeVoiceLanguage(String language) {
        if (language == null || language.isBlank()) return "vi";
        String candidate = language.trim().toLowerCase(Locale.ROOT);
        if ("vi".equals(candidate) || "vi-vn".equals(candidate)) {
            return "vi";
        }
        throw new BadRequestException("Chỉ hỗ trợ nhận diện giọng nói tiếng Việt (vi).");
    }

    public AiBookkeepingDraftResponse draftBookkeeping(
            String actor, BusinessOperationsReportResponse report) {
        businessContext.requireBusinessId(actor);
        Map<String, Object> safeMetrics = new java.util.LinkedHashMap<>();
        safeMetrics.put("fromDate", String.valueOf(report.fromDate()));
        safeMetrics.put("toDate", String.valueOf(report.toDate()));
        safeMetrics.put("salesRevenue", report.salesRevenue());
        safeMetrics.put("cashCollected", report.cashCollected());
        safeMetrics.put("debtIncurred", report.debtIncurred());
        safeMetrics.put("debtCollected", report.debtCollected());
        safeMetrics.put("closingReceivables", report.closingReceivables());
        safeMetrics.put("stockPurchaseValue", report.stockPurchaseValue());
        safeMetrics.put("netOperatingCashFlow", report.netOperatingCashFlow());
        safeMetrics.put("confirmedOrders", report.confirmedOrders());
        safeMetrics.put("confirmedStockImports", report.confirmedStockImports());
        safeMetrics.put("accountingStandard", "TT88/2021/TT-BTC; báo cáo quản trị, cần chủ hộ duyệt");
        return extractionClient.draftBookkeeping(safeMetrics);
    }
}
