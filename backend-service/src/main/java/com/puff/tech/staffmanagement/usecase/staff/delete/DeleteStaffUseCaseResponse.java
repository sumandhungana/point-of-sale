package com.puff.tech.staffmanagement.usecase.staff.delete;

import com.puff.tech.core.usecases.UCResponse;
import io.micronaut.serde.annotation.Serdeable;

@Serdeable
public record DeleteStaffUseCaseResponse(
        String message
) implements UCResponse {
}
