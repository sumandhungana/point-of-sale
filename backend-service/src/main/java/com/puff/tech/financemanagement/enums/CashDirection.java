package com.puff.tech.financemanagement.enums;

import java.util.Optional;

public enum CashDirection {
    IN, OUT;

    public static Optional<CashDirection> parse(String value) {
        if (value == null || value.isBlank()) return Optional.empty();
        try {
            return Optional.of(CashDirection.valueOf(value.trim().toUpperCase()));
        } catch (IllegalArgumentException e) {
            return Optional.empty();
        }
    }
}
