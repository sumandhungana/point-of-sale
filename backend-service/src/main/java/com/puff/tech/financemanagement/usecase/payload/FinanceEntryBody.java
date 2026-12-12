package com.puff.tech.financemanagement.usecase.payload;

import io.micronaut.core.annotation.Nullable;
import io.micronaut.serde.annotation.Serdeable;

import java.math.BigDecimal;
import java.time.LocalDate;

/** JSON body for creating / updating an income, expense or cashbook entry. */
@Serdeable
public record FinanceEntryBody(
        @Nullable LocalDate entryDate,
        @Nullable Long categoryId,
        @Nullable String categoryName,
        @Nullable String partyName,
        @Nullable String paymentMode,
        @Nullable BigDecimal amount,
        /** Cashbook only: IN or OUT. Ignored for income / expense. */
        @Nullable String direction,
        @Nullable String remarks
) {
}
