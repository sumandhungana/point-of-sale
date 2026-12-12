package com.puff.tech.onboarding.usecase.member.delete;

import com.puff.tech.core.usecases.UCRequest;
import io.micronaut.serde.annotation.Serdeable;

@Serdeable
public record DeleteOrganizationUCRequest(Long id) implements UCRequest {
}
