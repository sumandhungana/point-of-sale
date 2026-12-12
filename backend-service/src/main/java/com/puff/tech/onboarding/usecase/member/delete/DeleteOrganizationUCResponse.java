package com.puff.tech.onboarding.usecase.member.delete;

import com.puff.tech.core.usecases.UCResponse;
import io.micronaut.serde.annotation.Serdeable;
import lombok.Builder;

@Builder
@Serdeable
public record DeleteOrganizationUCResponse(
        Long id,
        String message
) implements UCResponse {
}
