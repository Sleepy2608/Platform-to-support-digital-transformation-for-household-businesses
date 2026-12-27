package com.hbdt.ai.controller;

import com.hbdt.entitlement.annotation.RequireFeature;
import org.junit.jupiter.api.Test;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.multipart.MultipartFile;

import static org.junit.jupiter.api.Assertions.*;

class AiControllerSecurityTest {
    @Test
    void aiEndpointsAllowEmployeeAndOwner() {
        String rule = AiController.class.getAnnotation(PreAuthorize.class).value();
        assertTrue(rule.contains("BUSINESS_OWNER"));
        assertTrue(rule.contains("EMPLOYEE"));
    }

    @Test
    void transcribeEndpointRequiresAiAssistantFeature() throws NoSuchMethodException {
        var method = AiController.class.getMethod(
                "transcribeVoice", MultipartFile.class, String.class, Authentication.class);
        RequireFeature feature = method.getAnnotation(RequireFeature.class);
        assertNotNull(feature);
        assertEquals("AI_ASSISTANT", feature.value());
    }
}
