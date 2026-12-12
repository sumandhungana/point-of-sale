package com.puff.tech.usermanagement.enums;

import lombok.Getter;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@Getter
public enum Permission {
    // Dashboard Permissions
    DASHBOARD_CUSTOMER_VIEW(Module.DASHBOARD, "customer:view", "Customer View"),
    DASHBOARD_SUPPLIER_VIEW(Module.DASHBOARD, "supplier:view", "Supplier View"),

    SYSTEM_METRICS(Module.SYSTEM_METRICS, "view", "View"),

    // User Permissions
    USER_CREATE(Module.USER, "create", "Add"),
    USER_UPDATE(Module.USER, "update", "Edit"),
    USER_DELETE(Module.USER, "delete", "Delete"),
    USER_FIND_ONE(Module.USER, "single", "View"),
    USER_FIND_ALL(Module.USER, "list", "List"),

    // Role & Permissions
    ROLE_PERMISSION_CREATE(Module.ROLE_PERMISSION_MANAGEMENT, "create", "Add"),
    ROLE_PERMISSION_UPDATE(Module.ROLE_PERMISSION_MANAGEMENT, "update", "Edit"),
    ROLE_PERMISSION_DELETE(Module.ROLE_PERMISSION_MANAGEMENT, "delete", "Delete"),
    ROLE_PERMISSION_FIND_ONE(Module.ROLE_PERMISSION_MANAGEMENT, "single", "View"),
    ROLE_PERMISSION_FIND_ALL(Module.ROLE_PERMISSION_MANAGEMENT, "list", "List"),

    // Staff Permissions
    STAFF_CREATE(Module.STAFF_MANAGEMENT, "create", "Add"),
    STAFF_UPDATE(Module.STAFF_MANAGEMENT, "update", "Edit"),
    STAFF_DELETE(Module.STAFF_MANAGEMENT, "delete", "Delete"),
    STAFF_FIND_ONE(Module.STAFF_MANAGEMENT, "single", "View"),
    STAFF_FIND_ALL(Module.STAFF_MANAGEMENT, "list", "List"),
    STAFF_PAYMENT(Module.STAFF_MANAGEMENT, "payment", "Payment"),

    // Customer Permissions
    CUSTOMER_CREATE(Module.CUSTOMER, "create", "Add"),
    CUSTOMER_UPDATE(Module.CUSTOMER, "update", "Edit"),
    CUSTOMER_DELETE(Module.CUSTOMER, "delete", "Delete"),
    CUSTOMER_FIND_ONE(Module.CUSTOMER, "single", "View"),
    CUSTOMER_FIND_ALL(Module.CUSTOMER, "list", "List"),
    CUSTOMER_PAYMENT(Module.CUSTOMER, "payment", "Payment"),

    // Supplier Permissions
    SUPPLIER_CREATE(Module.SUPPLIER, "create", "Add"),
    SUPPLIER_UPDATE(Module.SUPPLIER, "update", "Edit"),
    SUPPLIER_DELETE(Module.SUPPLIER, "delete", "Delete"),
    SUPPLIER_FIND_ONE(Module.SUPPLIER, "single", "View"),
    SUPPLIER_FIND_ALL(Module.SUPPLIER, "list", "List"),
    SUPPLIER_PAYMENT(Module.SUPPLIER, "payment", "Payment"),

    // Own KhataBook Permissions
    OWN_KHATA_BOOK_ONBOARDING(Module.OWN_KHATA_BOOK, "onboarding", "Onboard"),
    OWN_KHATA_BOOK_UPDATE(Module.OWN_KHATA_BOOK, "update", "Edit"),
    OWN_KHATA_BOOK_DELETE(Module.OWN_KHATA_BOOK, "delete", "Delete"),
    OWN_KHATA_BOOK_VIEW(Module.OWN_KHATA_BOOK, "view", "View"),
    OWN_KHATA_BOOK_SWITCH(Module.OWN_KHATA_BOOK, "switch", "Switch"),
    OWN_KHATA_BOOK_ALL_MEMBER(Module.OWN_KHATA_BOOK, "all:member", "List Members"),
    OWN_KHATA_BOOK_SELECTED(Module.OWN_KHATA_BOOK, "selected", "View Selected"),

    // Organization Permissions
    ORGANIZATION_List(Module.ORGANIZATION, "list", "List"),
    ORGANIZATION_SINGLE(Module.ORGANIZATION, "single", "View"),
    ORGANIZATION_REGISTRATION(Module.ORGANIZATION, "registration", "Register"),
    ORGANIZATION_ACTIVE(Module.ORGANIZATION, "user:active", "Activate / Deactivate"),
    ORGANIZATION_SELECTED(Module.ORGANIZATION, "selected", "View Selected"),
    ORGANIZATION_ROLE_CHANGE(Module.ORGANIZATION, "user:module_change", "Manage Modules"),
    ORGANIZATION_DELETE(Module.ORGANIZATION, "delete", "Delete"),

    // Rental Permissions
    RENTAL_ADD(Module.RENTAL, "add", "Add"),
    RENTAL_CREATE(Module.RENTAL, "create", "Create"),
    RENTAL_GET_ALL(Module.RENTAL, "all", "All"),
    RENTAL_LIST(Module.RENTAL, "list", "List"),
    RENTAL_FIND_ONE(Module.RENTAL, "single", "View"),
    RENTAL_UPDATE(Module.RENTAL, "update", "Edit"),
    RENTAL_DELETE(Module.RENTAL, "delete", "Delete"),
    RENTAL_PAYMENT(Module.RENTAL, "payment", "Payment"),

    // Staff Attendance Permissions
    STAFF_ATTENDANCE_CREATE(Module.STAFF_ATTENDANCE, "create", "Add"),
    STAFF_ATTENDANCE_UPDATE(Module.STAFF_ATTENDANCE, "update", "Edit"),
    STAFF_ATTENDANCE_DELETE(Module.STAFF_ATTENDANCE, "delete", "Delete"),
    STAFF_ATTENDANCE_FIND_ONE(Module.STAFF_ATTENDANCE, "single", "View"),
    STAFF_ATTENDANCE_FIND_ALL(Module.STAFF_ATTENDANCE, "list", "List"),

    // Loan Permissions
    LOAN_CREATE(Module.LOAN_MANAGEMENT, "create", "Add"),
    LOAN_UPDATE(Module.LOAN_MANAGEMENT, "update", "Edit"),
    LOAN_DELETE(Module.LOAN_MANAGEMENT, "delete", "Delete"),
    LOAN_FIND_ONE(Module.LOAN_MANAGEMENT, "single", "View"),
    LOAN_FIND_ALL(Module.LOAN_MANAGEMENT, "list", "List"),
    LOAN_PAYMENT(Module.LOAN_MANAGEMENT, "payment", "Payment"),
    LOAN_METRICS(Module.LOAN_MANAGEMENT, "metrics", "Metrics"),

    // Inventory Permissions
    INVENTORY_CATEGORY_ALL(Module.CATEGORY_MANAGEMENT, "all", "List"),
    INVENTORY_CATEGORY_ADD(Module.CATEGORY_MANAGEMENT, "add", "Add"),

    INVENTORY_PRODUCT_ALL(Module.PRODUCT_MANAGEMENT, "all", "List"),
    INVENTORY_PRODUCT_SINGLE(Module.PRODUCT_MANAGEMENT, "single", "View"),
    INVENTORY_PRODUCT_DELETE(Module.PRODUCT_MANAGEMENT, "delete", "Delete"),
    INVENTORY_PRODUCT_ADD(Module.PRODUCT_MANAGEMENT, "add", "Add"),
    INVENTORY_PRODUCT_UPDATE(Module.PRODUCT_MANAGEMENT, "edit", "Edit"),

    SALES_BILL_GENERATION(Module.SALES_BILL_MANAGEMENT, "generate", "Generate"),
    SALES_BILL_ADD(Module.SALES_BILL_MANAGEMENT, "add", "Add"),
    SALES_BILL_GET_ALL(Module.SALES_BILL_MANAGEMENT, "all", "List"),
    SALES_BILL_GET_SINGLE(Module.SALES_BILL_MANAGEMENT, "single", "View"),
    SALES_BILL_UPDATE(Module.SALES_BILL_MANAGEMENT, "update", "Edit"),

    PURCHASE_BILL_ADD(Module.PURCHASE_BILL_MANAGEMENT, "add", "Add"),
    PURCHASE_BILL_GET_ALL(Module.PURCHASE_BILL_MANAGEMENT, "all", "List"),
    PURCHASE_BILL_GENERATION(Module.PURCHASE_BILL_MANAGEMENT, "generate", "Generate"),
    PURCHASE_BILL_GET_SINGLE(Module.PURCHASE_BILL_MANAGEMENT, "single", "View"),
    PURCHASE_BILL_UPDATE(Module.PURCHASE_BILL_MANAGEMENT, "update", "Edit"),

    DEPOSIT_ADD(Module.DEPOSIT, "add", "Add"),
    DEPOSIT_GET(Module.DEPOSIT, "get", "View"),
    DEPOSIT_UPDATE(Module.DEPOSIT, "update", "Edit"),
    DEPOSIT_DELETE(Module.DEPOSIT, "delete", "Delete"),

    // Income / Expense / Cashbook Permissions
    INCOME_CREATE(Module.INCOME, "create", "Add"),
    INCOME_UPDATE(Module.INCOME, "update", "Edit"),
    INCOME_DELETE(Module.INCOME, "delete", "Delete"),
    INCOME_FIND_ALL(Module.INCOME, "list", "List"),

    EXPENSE_CREATE(Module.EXPENSE, "create", "Add"),
    EXPENSE_UPDATE(Module.EXPENSE, "update", "Edit"),
    EXPENSE_DELETE(Module.EXPENSE, "delete", "Delete"),
    EXPENSE_FIND_ALL(Module.EXPENSE, "list", "List"),

    CASHBOOK_CREATE(Module.CASHBOOK, "create", "Add"),
    CASHBOOK_UPDATE(Module.CASHBOOK, "update", "Edit"),
    CASHBOOK_DELETE(Module.CASHBOOK, "delete", "Delete"),
    CASHBOOK_FIND_ALL(Module.CASHBOOK, "list", "List"),

    // App Settings Permissions
    APP_SETTINGS_VIEW(Module.APP_SETTINGS, "view", "View"),
    APP_SETTINGS_UPDATE(Module.APP_SETTINGS, "update", "Edit"),
    APP_SETTINGS_RESET(Module.APP_SETTINGS, "reset", "Reset"),

    // Bills & Print Settings Permissions
    BILLS_PRINT_VIEW(Module.BILLS_PRINT_SETTINGS, "view", "View"),
    BILLS_PRINT_UPDATE(Module.BILLS_PRINT_SETTINGS, "update", "Edit"),
    BILLS_PRINT_RESET(Module.BILLS_PRINT_SETTINGS, "reset", "Reset"),

    // Integration / API / SMS / Gmail Notification Settings Permissions
    INTEGRATION_LIST(Module.INTEGRATION_SETTINGS, "list", "List"),
    INTEGRATION_VIEW(Module.INTEGRATION_SETTINGS, "view", "View"),
    INTEGRATION_CREATE(Module.INTEGRATION_SETTINGS, "create", "Add"),
    INTEGRATION_UPDATE(Module.INTEGRATION_SETTINGS, "update", "Edit"),
    INTEGRATION_DELETE(Module.INTEGRATION_SETTINGS, "delete", "Delete"),
    INTEGRATION_TEST(Module.INTEGRATION_SETTINGS, "test", "Test"),

    // Recycle Bin Permissions
    RECYCLE_BIN_VIEW(Module.RECYCLE_BIN, "view", "View"),
    RECYCLE_BIN_RESTORE(Module.RECYCLE_BIN, "restore", "Restore"),
    ;

    private final Module module;
    private final String action;
    private final String value; // e.g. "user:create"
    private final String displayName; // e.g. "Add User"

    Permission(Module module, String action, String displayName) {
        this.module = module;
        this.action = action;
        this.value = module.getCode() + ":" + action;
        this.displayName = displayName;
    }

    /**
     * Helper method to list all permissions associated with a given module.
     */
    public static List<Permission> getByModule(Module module) {
        return Arrays.stream(values())
                .filter(p -> p.getModule() == module)
                .collect(Collectors.toList());
    }

    /**
     * Exact lookup of a permission by its string value (e.g. "loan:create").
     */
    public static Optional<Permission> fromValue(String value) {
        if (value == null || value.isBlank()) return Optional.empty();
        String trimmed = value.trim();
        return Arrays.stream(values())
                .filter(p -> p.value.equals(trimmed))
                .findFirst();
    }

    public static String getDisplayNameByValue(String value) {
        if (value == null || value.isBlank()) return "";
        return Arrays.stream(values())
                .filter(p -> p.value.equalsIgnoreCase(value.trim()))
                .map(Permission::getDisplayName)
                .findFirst()
                .orElse(value);
    }

    public static Map<String, String> buildDisplayNameMap(List<String> values) {
        Map<String, String> map = new LinkedHashMap<>();
        if (values == null) return map;
        for (String v : values) {
            if (v != null && !v.isBlank()) {
                map.put(v, getDisplayNameByValue(v));
            }
        }
        return map;
    }
}
