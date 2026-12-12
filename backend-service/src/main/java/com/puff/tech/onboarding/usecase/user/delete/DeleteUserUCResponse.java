package com.puff.tech.onboarding.usecase.user.delete;

import com.puff.tech.core.usecases.UCResponse;
import io.micronaut.serde.annotation.Serdeable;
import lombok.Builder;

@Builder
@Serdeable
public record DeleteUserUCResponse(
        Long id,
        String message
) implements UCResponse {
}
