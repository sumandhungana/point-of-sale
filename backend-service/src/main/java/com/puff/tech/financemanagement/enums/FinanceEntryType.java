package com.puff.tech.financemanagement.enums;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

/**
 * The three money books. Income is always money IN, Expense always money OUT,
 * Cashbook entries carry their own direction (IN / OUT).
 */
@Getter
@RequiredArgsConstructor
public enum FinanceEntryType {
    INCOME("INC", "Income"),
    EXPENSE("EXP", "Expense"),
    CASHBOOK("CB", "Cashbook entry");

    private final String numberPrefix;
    private final String label;

    public String formatNumber(int seqNo) {
        return numberPrefix + "-" + String.format("%04d", seqNo);
    }
}
