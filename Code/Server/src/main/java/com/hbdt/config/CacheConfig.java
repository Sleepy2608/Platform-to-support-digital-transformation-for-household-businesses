package com.hbdt.config;

import org.springframework.boot.autoconfigure.condition.ConditionalOnMissingBean;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.cache.CacheManager;
import org.springframework.cache.annotation.EnableCaching;
import org.springframework.cache.concurrent.ConcurrentMapCacheManager;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.cache.RedisCacheConfiguration;
import org.springframework.data.redis.cache.RedisCacheManager;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.serializer.GenericJackson2JsonRedisSerializer;
import org.springframework.data.redis.serializer.RedisSerializationContext;

import java.time.Duration;
import java.util.Map;

/**
 * Caching configuration following ADR-006.
 * Uses Redis when app.cache.redis.enabled=true and falls back to an in-memory
 * ConcurrentMapCacheManager so local dev and tests run without Redis.
 */
@Configuration
@EnableCaching
public class CacheConfig {

    public static final String CACHE_REFERENCE_DATA = "hbdt:reference";
    public static final String CACHE_SUBSCRIPTION_PLANS = "hbdt:plans";
    public static final String CACHE_CATALOG_SUMMARY = "hbdt:catalog";

    static final Duration DEFAULT_TTL = Duration.ofMinutes(5);
    static final Duration REFERENCE_TTL = Duration.ofMinutes(30);
    static final Duration PLANS_TTL = Duration.ofMinutes(10);
    static final Duration CATALOG_TTL = Duration.ofMinutes(2);

    static Map<String, RedisCacheConfiguration> buildCacheConfigurations(RedisCacheConfiguration baseConfig) {
        return Map.of(
                CACHE_REFERENCE_DATA, baseConfig.entryTtl(REFERENCE_TTL),
                CACHE_SUBSCRIPTION_PLANS, baseConfig.entryTtl(PLANS_TTL),
                CACHE_CATALOG_SUMMARY, baseConfig.entryTtl(CATALOG_TTL)
        );
    }

    @Bean
    @ConditionalOnProperty(name = "app.cache.redis.enabled", havingValue = "true")
    public CacheManager redisCacheManager(RedisConnectionFactory connectionFactory) {
        RedisCacheConfiguration baseConfig = RedisCacheConfiguration.defaultCacheConfig()
                .entryTtl(DEFAULT_TTL)
                .disableCachingNullValues()
                .serializeValuesWith(
                        RedisSerializationContext.SerializationPair.fromSerializer(
                                new GenericJackson2JsonRedisSerializer()
                        )
                );

        return RedisCacheManager.builder(connectionFactory)
                .cacheDefaults(baseConfig)
                .withInitialCacheConfigurations(buildCacheConfigurations(baseConfig))
                .build();
    }

    @Bean
    @ConditionalOnMissingBean(CacheManager.class)
    public CacheManager fallbackCacheManager() {
        return new ConcurrentMapCacheManager(
                CACHE_REFERENCE_DATA,
                CACHE_SUBSCRIPTION_PLANS,
                CACHE_CATALOG_SUMMARY
        );
    }
}
