package com.puff.tech.onboarding.usecase.user.delete;

import com.puff.tech.core.usecases.UCRequest;
import io.micronaut.serde.annotation.Serdeable;

@Serdeable
public record DeleteUserUCRequest(Long id) implements UCRequest {
}
