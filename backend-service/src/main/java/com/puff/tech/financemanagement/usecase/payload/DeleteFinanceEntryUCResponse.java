package com.puff.tech.financemanagement.usecase.payload;

import com.puff.tech.core.usecases.UCResponse;
import io.micronaut.serde.annotation.Serdeable;

@Serdeable
public record DeleteFinanceEntryUCResponse(Long id, String message) implements UCResponse {
}
