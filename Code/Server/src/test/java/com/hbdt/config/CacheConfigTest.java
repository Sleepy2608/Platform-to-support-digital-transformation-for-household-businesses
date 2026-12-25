package com.hbdt.config;

import org.junit.jupiter.api.Test;
import org.springframework.cache.Cache;
import org.springframework.cache.CacheManager;
import org.springframework.data.redis.cache.RedisCacheConfiguration;

import java.time.Duration;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class CacheConfigTest {

    private final CacheConfig cacheConfig = new CacheConfig();

    @Test
    void fallbackCacheManagerSupportsPutGetAndEvict() {
        CacheManager manager = cacheConfig.fallbackCacheManager();
        Cache plansCache = manager.getCache(CacheConfig.CACHE_SUBSCRIPTION_PLANS);

        assertThat(plansCache).isNotNull();
        plansCache.put("active", "VIP");
        assertThat(plansCache.get("active", String.class)).isEqualTo("VIP");

        plansCache.evict("active");
        assertThat(plansCache.get("active")).isNull();
    }

    @Test
    void buildCacheConfigurationsAppliesAdr006Ttls() {
        RedisCacheConfiguration base = RedisCacheConfiguration.defaultCacheConfig();
        Map<String, RedisCacheConfiguration> configs = CacheConfig.buildCacheConfigurations(base);

        assertThat(configs).containsKeys(
                CacheConfig.CACHE_REFERENCE_DATA,
                CacheConfig.CACHE_SUBSCRIPTION_PLANS,
                CacheConfig.CACHE_CATALOG_SUMMARY
        );
        assertThat(configs.get(CacheConfig.CACHE_REFERENCE_DATA).getTtl()).isEqualTo(Duration.ofMinutes(30));
        assertThat(configs.get(CacheConfig.CACHE_SUBSCRIPTION_PLANS).getTtl()).isEqualTo(Duration.ofMinutes(10));
        assertThat(configs.get(CacheConfig.CACHE_CATALOG_SUMMARY).getTtl()).isEqualTo(Duration.ofMinutes(2));
    }
}
