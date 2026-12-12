package com.puff.tech.onboarding.usecase.onbaording;

import com.puff.tech.core.usecases.UCResponse;
import io.micronaut.serde.annotation.Serdeable;
import lombok.Builder;

@Serdeable
@Builder
public record OwnMemberOnboardingUCResponse(
        Long id,
        Long userId,
        String userName,
        String gmail,
        String organizationName,
        boolean ownKhataBookOnly,
        String message
) implements UCResponse {
}
