package com.puff.tech.onboarding.usecase.user.get;

import com.puff.tech.core.usecases.UCResponse;
import io.micronaut.serde.annotation.Serdeable;
import lombok.Builder;

import java.time.Instant;

@Serdeable
@Builder
public record GetUserUCResponse(
        Long userId,
        String userName,
        String email,
        String phoneNumber,
        String role,
        boolean isActive,
        boolean ownKhataBookOnly,
        Long memberId,
        boolean mainUser,
        boolean editable,
        boolean deletable,
        String lockReason,
        String createdBy,
        Instant createdAt,
        String updatedBy,
        Instant updatedAt
) implements UCResponse {
}
