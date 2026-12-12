package com.puff.tech.onboarding.usecase.user.update;

import com.puff.tech.core.usecases.UCRequest;
import io.micronaut.serde.annotation.Serdeable;
import lombok.Builder;

@Builder
@Serdeable
public record UpdateUserUCRequest(
        Long id,
        String userName,
        String email,
        String phoneNumber,
        String role,
        Boolean enable,
        String password
) implements UCRequest {
}
