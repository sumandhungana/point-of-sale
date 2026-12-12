package com.puff.tech.financemanagement.usecase.payload;

import com.puff.tech.core.usecases.UCResponse;
import com.puff.tech.financemanagement.repository.CashbookEntry;
import com.puff.tech.financemanagement.repository.FinanceEntryBase;
import io.micronaut.serde.annotation.Serdeable;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Serdeable
public record FinanceEntryResponse(
        Long id,
        String type,
        String entryNo,
        LocalDate entryDate,
        Long categoryId,
        String categoryName,
        String partyName,
        String paymentMode,
        BigDecimal amount,
        String direction,
        String remarks,
        String createdBy,
        Instant createdAt,
        String updatedBy,
        Instant updatedAt,
        /** Cashbook only: INCOME / EXPENSE when the row mirrors that entry, otherwise null. */
        String sourceType,
        Long sourceId,
        String sourceEntryNo
) implements UCResponse {

    public static FinanceEntryResponse from(String type, FinanceEntryBase e) {
        CashbookEntry linked = e instanceof CashbookEntry c ? c : null;
        return new FinanceEntryResponse(
                e.getId(), type, e.getEntryNo(), e.getEntryDate(), e.getCategoryId(), e.getCategoryName(),
                e.getPartyName(), e.getPaymentMode(), e.getAmount(), e.getDirection(), e.getRemarks(),
                e.getCreatedBy(), e.getCreatedAt(), e.getUpdatedBy(), e.getUpdatedAt(),
                linked == null ? null : linked.getSourceType(),
                linked == null ? null : linked.getSourceId(),
                linked == null ? null : linked.getSourceEntryNo());
    }
}
