package com.hbdt.analytics.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
@JsonInclude(JsonInclude.Include.NON_NULL)
public class SubscriptionRevenueResponse {

    private BigDecimal totalRevenue;
    private long paidInvoices;
    private long newSubscriptions;
    private LocalDate startDate;
    private LocalDate endDate;
    private List<PlanRevenueItem> plans;

    @Getter
    @Setter
    @NoArgsConstructor
    @AllArgsConstructor
    @Builder
    public static class PlanRevenueItem {
        private Long planId;
        private String planCode;
        private String planName;
        private long paidInvoices;
        private BigDecimal totalRevenue;
    }
}
