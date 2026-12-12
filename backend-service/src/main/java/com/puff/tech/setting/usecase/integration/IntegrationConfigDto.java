package com.puff.tech.setting.usecase.integration;

import com.puff.tech.core.usecases.UCResponse;
import com.puff.tech.setting.repository.IntegrationConfigEntity;
import io.micronaut.serde.annotation.Serdeable;

import java.time.Instant;

@Serdeable
public record IntegrationConfigDto(
        Long id,
        Long memberId,
        String category,
        String name,
        String provider,
        String endpointUrl,
        String authType,
        String maskedApiKey,
        String maskedApiSecret,
        String maskedToken,
        String username,
        String maskedPassword,
        boolean hasApiKey,
        boolean hasApiSecret,
        boolean hasToken,
        boolean hasPassword,
        String senderId,
        String replyTo,
        String smtpHost,
        Integer smtpPort,
        Boolean useTls,
        String httpMethod,
        String headersJson,
        String testTarget,
        String sampleMessage,
        Boolean isActive,
        Boolean isDefault,
        String notes,
        String createdBy,
        String updatedBy,
        Instant createdAt,
        Instant updatedAt
) implements UCResponse {
    public static IntegrationConfigDto from(IntegrationConfigEntity e) {
        return new IntegrationConfigDto(
                e.getId(),
                e.getMemberId(),
                e.getCategory(),
                e.getName(),
                e.getProvider(),
                e.getEndpointUrl(),
                e.getAuthType(),
                maskSecret(e.getApiKey()),
                maskSecret(e.getApiSecret()),
                maskSecret(e.getToken()),
                e.getUsername(),
                maskSecret(e.getPassword()),
                hasText(e.getApiKey()),
                hasText(e.getApiSecret()),
                hasText(e.getToken()),
                hasText(e.getPassword()),
                e.getSenderId(),
                e.getReplyTo(),
                e.getSmtpHost(),
                e.getSmtpPort(),
                e.getUseTls(),
                e.getHttpMethod(),
                e.getHeadersJson(),
                e.getTestTarget(),
                e.getSampleMessage(),
                e.getIsActive(),
                e.getIsDefault(),
                e.getNotes(),
                e.getCreatedBy(),
                e.getUpdatedBy(),
                e.getCreatedAt(),
                e.getUpdatedAt()
        );
    }

    private static boolean hasText(String s) {
        return s != null && !s.isBlank();
    }

    public static String maskSecret(String value) {
        if (value == null || value.isBlank()) return "";
        String trimmed = value.trim();
        if (trimmed.length() <= 4) {
            return "••••";
        }
        return "••••••••" + trimmed.substring(trimmed.length() - 4);
    }
}
