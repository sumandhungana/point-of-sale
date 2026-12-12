package com.puff.tech.onboarding.usecase.member.deleteown;

import com.puff.tech.core.usecases.UCResponse;
import io.micronaut.serde.annotation.Serdeable;
import lombok.Builder;

@Builder
@Serdeable
public record DeleteOwnKhataBookUCResponse(Long id, String message) implements UCResponse {
}
