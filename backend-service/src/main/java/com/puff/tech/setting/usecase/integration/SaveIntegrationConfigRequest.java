package com.puff.tech.setting.usecase.integration;

import com.puff.tech.core.usecases.UCRequest;
import io.micronaut.core.annotation.Nullable;
import io.micronaut.serde.annotation.Serdeable;

@Serdeable
public record SaveIntegrationConfigRequest(
        @Nullable Long id,
        String category,
        String name,
        @Nullable String provider,
        @Nullable String endpointUrl,
        @Nullable String authType,
        @Nullable String apiKey,
        @Nullable String apiSecret,
        @Nullable String token,
        @Nullable String username,
        @Nullable String password,
        @Nullable String senderId,
        @Nullable String replyTo,
        @Nullable String smtpHost,
        @Nullable Integer smtpPort,
        @Nullable Boolean useTls,
        @Nullable String httpMethod,
        @Nullable String headersJson,
        @Nullable String testTarget,
        @Nullable String sampleMessage,
        @Nullable Boolean isActive,
        @Nullable Boolean isDefault,
        @Nullable String notes
) implements UCRequest {
}
