package com.puff.tech.rentalitem.usecase.delete;

import com.puff.tech.core.usecases.UCRequest;
import io.micronaut.serde.annotation.Serdeable;

@Serdeable
public record DeleteRentalUCRequest(
        Long id
) implements UCRequest {
}

