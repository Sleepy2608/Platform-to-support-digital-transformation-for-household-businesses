package com.hbdt.common.security;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtTokenProviderTest {

    private static final String TEST_SECRET = "0123456789abcdef0123456789abcdef0123456789abcdef";

    private JwtTokenProvider tokenProvider;

    @BeforeEach
    void setUp() {
        tokenProvider = new JwtTokenProvider(TEST_SECRET, 60_000L, 120_000L);
    }

    @Test
    void validTokenPassesValidationAndExtractsUsername() {
        String token = tokenProvider.generateAccessTokenFromUsername("owner1");

        assertThat(token.length()).isLessThanOrEqualTo(JwtTokenProvider.MAX_TOKEN_LENGTH);
        assertThat(tokenProvider.validateToken(token)).isTrue();
        assertThat(tokenProvider.getUsernameFromToken(token)).isEqualTo("owner1");
    }

    @Test
    void nullAndBlankTokensAreRejected() {
        assertThat(tokenProvider.validateToken(null)).isFalse();
        assertThat(tokenProvider.validateToken("")).isFalse();
        assertThat(tokenProvider.validateToken("   ")).isFalse();

        assertThatThrownBy(() -> tokenProvider.getUsernameFromToken(null))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("empty");
        assertThatThrownBy(() -> tokenProvider.getUsernameFromToken("   "))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("empty");
    }

    @Test
    void oversizedTokenIsRejectedBeforeParsing() {
        String oversized = "a".repeat(JwtTokenProvider.MAX_TOKEN_LENGTH + 1);

        assertThat(tokenProvider.validateToken(oversized)).isFalse();
        assertThatThrownBy(() -> tokenProvider.getUsernameFromToken(oversized))
                .isInstanceOf(IllegalArgumentException.class)
                .hasMessageContaining("maximum allowed length");
    }
}
