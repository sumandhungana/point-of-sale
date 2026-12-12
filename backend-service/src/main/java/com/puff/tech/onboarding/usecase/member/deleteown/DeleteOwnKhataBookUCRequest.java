package com.puff.tech.onboarding.usecase.member.deleteown;

import com.puff.tech.core.usecases.UCRequest;
import io.micronaut.serde.annotation.Serdeable;

@Serdeable
public record DeleteOwnKhataBookUCRequest(Long id) implements UCRequest {
}
