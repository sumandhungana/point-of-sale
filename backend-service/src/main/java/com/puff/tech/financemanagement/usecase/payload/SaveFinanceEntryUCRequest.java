package com.puff.tech.financemanagement.usecase.payload;

import com.puff.tech.core.usecases.UCRequest;
import com.puff.tech.financemanagement.enums.FinanceEntryType;
import io.micronaut.core.annotation.Nullable;

/** id == null creates a new entry, otherwise updates that entry. */
public record SaveFinanceEntryUCRequest(
        FinanceEntryType type,
        @Nullable Long id,
        FinanceEntryBody body
) implements UCRequest {
}
