package com.puff.tech.financemanagement.repository;

import io.micronaut.core.annotation.Introspected;
import io.micronaut.data.annotation.MappedEntity;
import io.micronaut.serde.annotation.Serdeable;

@Introspected
@Serdeable
@MappedEntity("income_entries")
public class IncomeEntry extends FinanceEntryBase {
}
