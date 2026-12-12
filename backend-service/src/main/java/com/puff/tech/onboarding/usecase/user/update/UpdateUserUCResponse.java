package com.puff.tech.onboarding.usecase.user.update;

import com.puff.tech.core.usecases.UCResponse;
import io.micronaut.serde.annotation.Serdeable;
import lombok.Builder;

import java.time.Instant;

@Builder
@Serdeable
public record UpdateUserUCResponse(
        Long id,
        Long userId,
        String userName,
        String email,
        String phoneNumber,
        String role,
        Boolean isActive,
        Long memberId,
        String updatedBy,
        Instant updatedAt,
        String message
) implements UCResponse {
}
