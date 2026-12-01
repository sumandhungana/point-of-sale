package com.puff.tech.rentalitem.usecase.update;

import com.puff.tech.core.usecases.UCResponse;
import io.micronaut.serde.annotation.Serdeable;

@Serdeable
public record UpdateRentalUCResponse(
        Long id,
        String rentalItemName
) implements UCResponse {
}

