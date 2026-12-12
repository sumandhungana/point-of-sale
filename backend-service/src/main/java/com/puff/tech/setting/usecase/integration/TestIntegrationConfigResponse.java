package com.puff.tech.setting.usecase.integration;

import com.puff.tech.core.usecases.UCResponse;
import io.micronaut.serde.annotation.Serdeable;

@Serdeable
public record TestIntegrationConfigResponse(
        boolean success,
        Integer statusCode,
        Long latencyMs,
        String message,
        String details
) implements UCResponse {
}
