package com.puff.tech.recyclebin.enums;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.util.Optional;

@Getter
@RequiredArgsConstructor
public enum RecycleBinEntityType {
    KHATABOOK("KhataBook"),
    ORGANIZATION("Organization"),
    USER("User"),
    CUSTOMER("Customer"),
    SUPPLIER("Supplier"),
    PRODUCT("Product"),
    SALES("Sales"),
    INCOME("Income"),
    EXPENSES("Expenses");

    private final String displayName;

    public static Optional<RecycleBinEntityType> fromString(String value) {
        if (value == null || value.isBlank() || "ALL".equalsIgnoreCase(value.trim())) {
            return Optional.empty();
        }
        String normalized = value.trim().toUpperCase();
        if ("EXPENSE".equals(normalized)) {
            return Optional.of(EXPENSES);
        }
        if ("SALE".equals(normalized) || "SALES_BILL".equals(normalized)) {
            return Optional.of(SALES);
        }
        if ("ORG".equals(normalized) || "ORGANISATION".equals(normalized)) {
            return Optional.of(ORGANIZATION);
        }
        if ("USERS".equals(normalized) || "ACCOUNT".equals(normalized)) {
            return Optional.of(USER);
        }
        for (RecycleBinEntityType type : values()) {
            if (type.name().equalsIgnoreCase(normalized)) {
                return Optional.of(type);
            }
        }
        return Optional.empty();
    }
}
