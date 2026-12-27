package com.hbdt.ai.dto;

public record AiTranscribeResponse(
        String text,
        String language,
        String provider
) {}
