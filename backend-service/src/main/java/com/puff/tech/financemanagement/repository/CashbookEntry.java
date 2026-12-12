package com.puff.tech.financemanagement.repository;

import io.micronaut.core.annotation.Introspected;
import io.micronaut.core.annotation.Nullable;
import io.micronaut.data.annotation.MappedEntity;
import io.micronaut.serde.annotation.Serdeable;
import lombok.Getter;
import lombok.Setter;

/**
 * A cashbook row. Manual rows have no source; rows mirrored from an income or expense entry
 * carry sourceType (INCOME / EXPENSE), sourceId and sourceEntryNo and are kept in sync by
 * {@link com.puff.tech.financemanagement.service.CashbookLinkService}.
 */
@Getter
@Setter
@Introspected
@Serdeable
@MappedEntity("cashbook_entries")
public class CashbookEntry extends FinanceEntryBase {

    @Nullable
    private String sourceType;

    @Nullable
    private Long sourceId;

    @Nullable
    private String sourceEntryNo;

    public boolean isLinked() {
        return sourceType != null && sourceId != null;
    }
}
