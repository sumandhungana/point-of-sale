package com.puff.tech.financemanagement.usecase.payload;

import com.puff.tech.core.usecases.UCRequest;
import com.puff.tech.financemanagement.enums.FinanceEntryType;

public record ListFinanceEntriesUCRequest(FinanceEntryType type) implements UCRequest {
}
