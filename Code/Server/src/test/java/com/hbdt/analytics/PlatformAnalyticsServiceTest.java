package com.hbdt.analytics;

import com.hbdt.analytics.dto.PlatformAnalyticsResponse;
import com.hbdt.analytics.dto.PlatformUserDetailResponse;
import com.hbdt.analytics.dto.SubscriptionRevenueResponse;
import com.hbdt.analytics.service.PlatformAnalyticsService;
import com.hbdt.common.exception.BadRequestException;
import com.hbdt.entity.Role;
import com.hbdt.entity.User;
import com.hbdt.entity.enums.RoleType;
import com.hbdt.entity.enums.SubscriptionStatus;
import com.hbdt.entity.enums.UserStatus;
import com.hbdt.repository.ServiceInvoiceRepository;
import com.hbdt.repository.SubscriptionRepository;
import com.hbdt.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PlatformAnalyticsServiceTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private SubscriptionRepository subscriptionRepository;
    @Mock
    private ServiceInvoiceRepository serviceInvoiceRepository;

    private PlatformAnalyticsService platformAnalyticsService;

    @BeforeEach
    void setUp() {
        platformAnalyticsService = new PlatformAnalyticsService(
                userRepository, subscriptionRepository, serviceInvoiceRepository);
    }

    @Test
    void getPlatformAnalyticsReturnsCorrectCounts() {
        when(userRepository.countByRole_NameAndStatus(RoleType.BUSINESS_OWNER, UserStatus.ACTIVE)).thenReturn(4L);
        when(userRepository.countByStatus(UserStatus.ACTIVE)).thenReturn(10L);
        when(userRepository.count()).thenReturn(15L);
        when(subscriptionRepository.countByStatusIn(
                eq(Set.of(SubscriptionStatus.ACTIVE, SubscriptionStatus.EXPIRED, SubscriptionStatus.CANCELLED))))
                .thenReturn(6L);

        PlatformAnalyticsResponse res = platformAnalyticsService.getPlatformAnalytics(null, null);

        assertNotNull(res);
        assertEquals(4L, res.getTotalOwners());
        assertEquals(10L, res.getActiveUsers());
        assertEquals(15L, res.getNewUsers());
        assertEquals(6L, res.getNewSubscriptions());
    }

    @Test
    void getSubscriptionRevenueAggregatesPaidInvoicesByPlan() {
        ServiceInvoiceRepository.PlanRevenueProjection pro = projection(2L, "PRO", "Pro Monthly", 3L, new BigDecimal("1197000.00"));
        ServiceInvoiceRepository.PlanRevenueProjection std = projection(1L, "STANDARD", "Standard", 2L, new BigDecimal("398000.00"));
        when(serviceInvoiceRepository.aggregatePaidRevenueByPlan(null, null)).thenReturn(List.of(pro, std));
        when(subscriptionRepository.countByStatusIn(
                eq(Set.of(SubscriptionStatus.ACTIVE, SubscriptionStatus.EXPIRED, SubscriptionStatus.CANCELLED))))
                .thenReturn(5L);

        SubscriptionRevenueResponse res = platformAnalyticsService.getSubscriptionRevenue(null, null);

        assertEquals(0, new BigDecimal("1595000.00").compareTo(res.getTotalRevenue()));
        assertEquals(5L, res.getPaidInvoices());
        assertEquals(5L, res.getNewSubscriptions());
        assertEquals(2, res.getPlans().size());
        assertEquals("PRO", res.getPlans().get(0).getPlanCode());
    }

    @Test
    void getSubscriptionRevenueThrowsExceptionWhenStartDateAfterEndDate() {
        LocalDate start = LocalDate.of(2026, 9, 10);
        LocalDate end = LocalDate.of(2026, 9, 5);

        assertThrows(BadRequestException.class, () -> platformAnalyticsService.getSubscriptionRevenue(start, end));
    }

    private static ServiceInvoiceRepository.PlanRevenueProjection projection(
            Long id, String code, String name, long invoices, BigDecimal total) {
        return new ServiceInvoiceRepository.PlanRevenueProjection() {
            @Override public Long getPlanId() { return id; }
            @Override public String getPlanCode() { return code; }
            @Override public String getPlanName() { return name; }
            @Override public long getPaidInvoices() { return invoices; }
            @Override public BigDecimal getTotalRevenue() { return total; }
        };
    }

    @Test
    void getPlatformAnalyticsThrowsExceptionWhenStartDateAfterEndDate() {
        LocalDate start = LocalDate.of(2026, 9, 10);
        LocalDate end = LocalDate.of(2026, 9, 5);

        assertThrows(BadRequestException.class, () -> platformAnalyticsService.getPlatformAnalytics(start, end));
    }

    @Test
    void getPlatformUserDetailsForOwnersReturnsOnlyActiveOwners() {
        Role role = Role.builder().name(RoleType.BUSINESS_OWNER).build();
        User user = User.builder()
                .id(1L)
                .username("owner1")
                .fullName("Owner Test")
                .email("owner@test.com")
                .role(role)
                .status(UserStatus.ACTIVE)
                .build();

        when(userRepository.findByRole_NameAndStatusOrderByCreatedAtDesc(RoleType.BUSINESS_OWNER, UserStatus.ACTIVE))
                .thenReturn(List.of(user));

        List<PlatformUserDetailResponse> list = platformAnalyticsService.getPlatformUserDetails("owners", null, null);

        assertNotNull(list);
        assertEquals(1, list.size());
        assertEquals("owner1", list.get(0).getUsername());
        assertEquals("BUSINESS_OWNER", list.get(0).getRoleName());
        assertEquals(UserStatus.ACTIVE, list.get(0).getStatus());
    }

    @Test
    void getPlatformUserDetailsForActiveUsersReturnsUsers() {
        Role role = Role.builder().name(RoleType.MANAGER).build();
        User user = User.builder()
                .id(2L)
                .username("manager1")
                .fullName("Manager Test")
                .role(role)
                .status(UserStatus.ACTIVE)
                .build();

        when(userRepository.findByStatusOrderByCreatedAtDesc(UserStatus.ACTIVE))
                .thenReturn(List.of(user));

        List<PlatformUserDetailResponse> list = platformAnalyticsService.getPlatformUserDetails("active_users", null, null);

        assertEquals(1, list.size());
        assertEquals("manager1", list.get(0).getUsername());
    }

    @Test
    void getPlatformUserDetailsForNewUsersReturnsUsers() {
        User user = User.builder()
                .id(3L)
                .username("newbie")
                .fullName("New User")
                .createdAt(LocalDateTime.now())
                .status(UserStatus.ACTIVE)
                .build();

        when(userRepository.findAllByOrderByCreatedAtDesc()).thenReturn(List.of(user));

        List<PlatformUserDetailResponse> list = platformAnalyticsService.getPlatformUserDetails("new_users", null, null);

        assertEquals(1, list.size());
        assertEquals("newbie", list.get(0).getUsername());
    }

    @Test
    void getPlatformUserDetailsThrowsOnInvalidType() {
        assertThrows(BadRequestException.class, () -> platformAnalyticsService.getPlatformUserDetails("invalid_type", null, null));
    }
}
