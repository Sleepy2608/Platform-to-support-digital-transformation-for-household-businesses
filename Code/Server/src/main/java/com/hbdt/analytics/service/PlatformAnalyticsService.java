package com.hbdt.analytics.service;

import com.hbdt.analytics.dto.PlatformAnalyticsResponse;
import com.hbdt.analytics.dto.PlatformUserDetailResponse;
import com.hbdt.analytics.dto.SubscriptionRevenueResponse;
import com.hbdt.common.exception.BadRequestException;
import com.hbdt.entity.User;
import com.hbdt.entity.enums.RoleType;
import com.hbdt.entity.enums.SubscriptionStatus;
import com.hbdt.entity.enums.UserStatus;
import com.hbdt.repository.ServiceInvoiceRepository;
import com.hbdt.repository.SubscriptionRepository;
import com.hbdt.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.util.List;
import java.util.Set;

@Service
@Transactional(readOnly = true)
public class PlatformAnalyticsService {

    private static final Set<SubscriptionStatus> BILLABLE_SUBSCRIPTION_STATUSES = Set.of(
            SubscriptionStatus.ACTIVE,
            SubscriptionStatus.EXPIRED,
            SubscriptionStatus.CANCELLED
    );

    private final UserRepository userRepository;
    private final SubscriptionRepository subscriptionRepository;
    private final ServiceInvoiceRepository serviceInvoiceRepository;

    public PlatformAnalyticsService(
            UserRepository userRepository,
            SubscriptionRepository subscriptionRepository,
            ServiceInvoiceRepository serviceInvoiceRepository) {
        this.userRepository = userRepository;
        this.subscriptionRepository = subscriptionRepository;
        this.serviceInvoiceRepository = serviceInvoiceRepository;
    }

    public PlatformAnalyticsResponse getPlatformAnalytics(LocalDate startDate, LocalDate endDate) {
        validateDateRange(startDate, endDate);

        long totalOwners = userRepository.countByRole_NameAndStatus(RoleType.BUSINESS_OWNER, UserStatus.ACTIVE);
        long activeUsers = userRepository.countByStatus(UserStatus.ACTIVE);

        long newUsers;
        if (startDate != null && endDate != null) {
            LocalDateTime startDateTime = startDate.atStartOfDay();
            LocalDateTime endDateTime = endDate.atTime(LocalTime.MAX);
            newUsers = userRepository.countByCreatedAtBetween(startDateTime, endDateTime);
        } else if (startDate != null) {
            LocalDateTime startDateTime = startDate.atStartOfDay();
            newUsers = userRepository.countByCreatedAtGreaterThanEqual(startDateTime);
        } else if (endDate != null) {
            LocalDateTime endDateTime = endDate.atTime(LocalTime.MAX);
            newUsers = userRepository.countByCreatedAtLessThanEqual(endDateTime);
        } else {
            newUsers = userRepository.count();
        }

        long newSubscriptions = countSubscriptions(startDate, endDate);

        return PlatformAnalyticsResponse.builder()
                .totalOwners(totalOwners)
                .activeUsers(activeUsers)
                .newUsers(newUsers)
                .newSubscriptions(newSubscriptions)
                .startDate(startDate)
                .endDate(endDate)
                .build();
    }

    public SubscriptionRevenueResponse getSubscriptionRevenue(LocalDate startDate, LocalDate endDate) {
        validateDateRange(startDate, endDate);

        LocalDateTime startDateTime = startDate != null ? startDate.atStartOfDay() : null;
        LocalDateTime endDateTime = endDate != null ? endDate.atTime(LocalTime.MAX) : null;

        List<ServiceInvoiceRepository.PlanRevenueProjection> rows =
                serviceInvoiceRepository.aggregatePaidRevenueByPlan(startDateTime, endDateTime);

        List<SubscriptionRevenueResponse.PlanRevenueItem> plans = rows.stream()
                .map(row -> SubscriptionRevenueResponse.PlanRevenueItem.builder()
                        .planId(row.getPlanId())
                        .planCode(row.getPlanCode())
                        .planName(row.getPlanName())
                        .paidInvoices(row.getPaidInvoices())
                        .totalRevenue(row.getTotalRevenue() != null ? row.getTotalRevenue() : BigDecimal.ZERO)
                        .build())
                .toList();

        BigDecimal totalRevenue = plans.stream()
                .map(SubscriptionRevenueResponse.PlanRevenueItem::getTotalRevenue)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        long paidInvoices = plans.stream()
                .mapToLong(SubscriptionRevenueResponse.PlanRevenueItem::getPaidInvoices)
                .sum();

        return SubscriptionRevenueResponse.builder()
                .totalRevenue(totalRevenue)
                .paidInvoices(paidInvoices)
                .newSubscriptions(countSubscriptions(startDate, endDate))
                .startDate(startDate)
                .endDate(endDate)
                .plans(plans)
                .build();
    }

    private long countSubscriptions(LocalDate startDate, LocalDate endDate) {
        if (startDate != null && endDate != null) {
            return subscriptionRepository.countByCreatedAtBetweenAndStatusIn(
                    startDate.atStartOfDay(), endDate.atTime(LocalTime.MAX), BILLABLE_SUBSCRIPTION_STATUSES);
        }
        if (startDate != null) {
            return subscriptionRepository.countByCreatedAtGreaterThanEqualAndStatusIn(
                    startDate.atStartOfDay(), BILLABLE_SUBSCRIPTION_STATUSES);
        }
        if (endDate != null) {
            return subscriptionRepository.countByCreatedAtLessThanEqualAndStatusIn(
                    endDate.atTime(LocalTime.MAX), BILLABLE_SUBSCRIPTION_STATUSES);
        }
        return subscriptionRepository.countByStatusIn(BILLABLE_SUBSCRIPTION_STATUSES);
    }

    private void validateDateRange(LocalDate startDate, LocalDate endDate) {
        if (startDate != null && endDate != null && startDate.isAfter(endDate)) {
            throw new BadRequestException("Ngày bắt đầu (startDate) không được lớn hơn ngày kết thúc (endDate)");
        }
    }

    public List<PlatformUserDetailResponse> getPlatformUserDetails(String type, LocalDate startDate, LocalDate endDate) {
        if (type == null || type.isBlank()) {
            throw new BadRequestException("Tham số 'type' không được để trống (hợp lệ: owners, active_users, new_users)");
        }

        if (startDate != null && endDate != null && startDate.isAfter(endDate)) {
            throw new BadRequestException("Ngày bắt đầu (startDate) không được lớn hơn ngày kết thúc (endDate)");
        }

        String normalizedType = type.trim().toLowerCase();
        List<User> users;

        switch (normalizedType) {
            case "owners":
            case "owner":
                users = userRepository.findByRole_NameAndStatusOrderByCreatedAtDesc(RoleType.BUSINESS_OWNER, UserStatus.ACTIVE);
                break;

            case "active_users":
            case "active-users":
            case "active":
                users = userRepository.findByStatusOrderByCreatedAtDesc(UserStatus.ACTIVE);
                break;

            case "new_users":
            case "new-users":
            case "new":
                if (startDate != null && endDate != null) {
                    LocalDateTime startDateTime = startDate.atStartOfDay();
                    LocalDateTime endDateTime = endDate.atTime(LocalTime.MAX);
                    users = userRepository.findByCreatedAtBetweenOrderByCreatedAtDesc(startDateTime, endDateTime);
                } else if (startDate != null) {
                    LocalDateTime startDateTime = startDate.atStartOfDay();
                    users = userRepository.findByCreatedAtGreaterThanEqualOrderByCreatedAtDesc(startDateTime);
                } else if (endDate != null) {
                    LocalDateTime endDateTime = endDate.atTime(LocalTime.MAX);
                    users = userRepository.findByCreatedAtLessThanEqualOrderByCreatedAtDesc(endDateTime);
                } else {
                    users = userRepository.findAllByOrderByCreatedAtDesc();
                }
                break;

            default:
                throw new BadRequestException("Loại danh sách không hợp lệ: " + type + ". Cho phép: owners, active_users, new_users");
        }

        return users.stream().map(this::mapToUserDetailResponse).toList();
    }

    private PlatformUserDetailResponse mapToUserDetailResponse(User user) {
        return PlatformUserDetailResponse.builder()
                .id(user.getId())
                .username(user.getUsername())
                .fullName(user.getFullName())
                .email(user.getEmail())
                .phone(user.getPhone())
                .roleName(user.getRole() != null && user.getRole().getName() != null ? user.getRole().getName().name() : null)
                .status(user.getStatus())
                .businessId(user.getBusinessId())
                .createdAt(user.getCreatedAt())
                .lastLoginAt(user.getLastLoginAt())
                .build();
    }
}
