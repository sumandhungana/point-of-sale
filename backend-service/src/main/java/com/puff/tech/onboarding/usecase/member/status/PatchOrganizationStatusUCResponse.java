package com.puff.tech.onboarding.usecase.member.status;

import com.puff.tech.core.usecases.UCResponse;
import io.micronaut.serde.annotation.Serdeable;
import lombok.Builder;

@Builder
@Serdeable
public record PatchOrganizationStatusUCResponse(
        Long memberId,
        Long userId,
        Boolean isActive,
        String status,
        String message
) implements UCResponse {
}
