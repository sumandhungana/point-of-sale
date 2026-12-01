package com.puff.tech.rentalitem.usecase.delete;

import com.puff.tech.core.usecases.UCResponse;
import io.micronaut.serde.annotation.Serdeable;

@Serdeable
public record DeleteRentalUCResponse(
        String message
) implements UCResponse {
}

