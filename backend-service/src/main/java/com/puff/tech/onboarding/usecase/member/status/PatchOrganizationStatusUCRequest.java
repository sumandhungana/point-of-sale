package com.puff.tech.onboarding.usecase.member.status;

import com.puff.tech.core.usecases.UCRequest;
import io.micronaut.serde.annotation.Serdeable;
import lombok.Builder;

@Builder
@Serdeable
public record PatchOrganizationStatusUCRequest(
        Long memberId,
        Long userId,
        Boolean isActive
) implements UCRequest {
}
