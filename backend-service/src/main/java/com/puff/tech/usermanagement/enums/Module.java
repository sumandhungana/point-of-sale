package com.puff.tech.usermanagement.enums;

import lombok.Getter;
import lombok.RequiredArgsConstructor;

import java.util.Arrays;

@Getter
@RequiredArgsConstructor
public enum Module {
    DASHBOARD("dashboard", "Dashboard"),
    SYSTEM_METRICS("systemMetrics", "System Metrics"),
    USER("user", "User"),
    CUSTOMER("customer", "Customer"),
    SUPPLIER("supplier", "Supplier"),
    RENTAL("rental", "Rental"),
    OWN_KHATA_BOOK("ownKhataBook", "KhataBook"),
    MEMBER("member", "Member"),
    STAFF_MANAGEMENT("staffManagement", "Staff"),
    ORGANIZATION("organization", "Organization"),
    ROLE_PERMISSION_MANAGEMENT("roleAndPermissions", "Roles & Permissions"),
    INVENTORY_MANAGEMENT("inventory", "Inventory"),
    CATEGORY_MANAGEMENT("category", "Category"),
    PRODUCT_MANAGEMENT("product", "Product"),
    SALES_BILL_MANAGEMENT("salesBill", "Sales Bill"),
    PURCHASE_BILL_MANAGEMENT("purchaseBill", "Purchase Bill"),
    LOAN_MANAGEMENT("loan", "Loan"),
    STAFF_ATTENDANCE("staffAttendance", "Staff Attendance"),
    APP_SETTINGS("appSettings", "App Settings"),
    BILLS_PRINT_SETTINGS("billsAndPrintSettings", "Bills & Print Settings"),
    INTEGRATION_SETTINGS("integrationSettings", "API & Notifications"),
    DEPOSIT("deposit", "Deposit"),
    INCOME("income", "Income"),
    EXPENSE("expense", "Expense"),
    CASHBOOK("cashbook", "Cashbook"),
    RECYCLE_BIN("recycleBin", "Recycle Bin"),
    ;

    private final String code;
    private final String displayName;

    public static String getDisplayNameByCode(String code) {
        if (code == null || code.isBlank()) return "General";
        return Arrays.stream(values())
                .filter(m -> m.code.equalsIgnoreCase(code.trim()))
                .map(Module::getDisplayName)
                .findFirst()
                .orElse(code);
    }
}
