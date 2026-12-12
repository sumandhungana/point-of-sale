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
    // Dashboard Module Permissions
    DASHBOARD_CUSTOMER_VIEW(Module.DASHBOARD, "customer:view", "View Customer Dashboard"),
    DASHBOARD_SUPPLIER_VIEW(Module.DASHBOARD, "supplier:view", "View Supplier Dashboard"),

    SYSTEM_METRICS(Module.SYSTEM_METRICS, "view", "View System Metrics"),

    // User Module Permissions
    USER_CREATE(Module.USER, "create", "Add User"),
    USER_UPDATE(Module.USER, "update", "Update User"),
    USER_DELETE(Module.USER, "delete", "Delete User"),
    USER_FIND_ONE(Module.USER, "single", "View User"),
    USER_FIND_ALL(Module.USER, "list", "List Users"),

    // Role & Permissions Module Permissions
    ROLE_PERMISSION_CREATE(Module.ROLE_PERMISSION_MANAGEMENT, "create", "Add Role"),
    ROLE_PERMISSION_UPDATE(Module.ROLE_PERMISSION_MANAGEMENT, "update", "Update Role"),
    ROLE_PERMISSION_DELETE(Module.ROLE_PERMISSION_MANAGEMENT, "delete", "Delete Role"),
    ROLE_PERMISSION_FIND_ONE(Module.ROLE_PERMISSION_MANAGEMENT, "single", "View Role"),
    ROLE_PERMISSION_FIND_ALL(Module.ROLE_PERMISSION_MANAGEMENT, "list", "List Roles"),

    // Staff Module Permissions
    STAFF_CREATE(Module.STAFF_MANAGEMENT, "create", "Add Staff"),
    STAFF_UPDATE(Module.STAFF_MANAGEMENT, "update", "Update Staff"),
    STAFF_DELETE(Module.STAFF_MANAGEMENT, "delete", "Delete Staff"),
    STAFF_FIND_ONE(Module.STAFF_MANAGEMENT, "single", "View Staff"),
    STAFF_FIND_ALL(Module.STAFF_MANAGEMENT, "list", "List Staff"),
    STAFF_PAYMENT(Module.STAFF_MANAGEMENT, "payment", "Staff Payment"),

    // Customer Module Permissions
    CUSTOMER_CREATE(Module.CUSTOMER, "create", "Add Customer"),
    CUSTOMER_UPDATE(Module.CUSTOMER, "update", "Update Customer"),
    CUSTOMER_DELETE(Module.CUSTOMER, "delete", "Delete Customer"),
    CUSTOMER_FIND_ONE(Module.CUSTOMER, "single", "View Customer"),
    CUSTOMER_FIND_ALL(Module.CUSTOMER, "list", "List Customers"),
    CUSTOMER_PAYMENT(Module.CUSTOMER, "payment", "Customer Payment"),

    // Supplier Module Permissions
    SUPPLIER_CREATE(Module.SUPPLIER, "create", "Add Supplier"),
    SUPPLIER_UPDATE(Module.SUPPLIER, "update", "Update Supplier"),
    SUPPLIER_DELETE(Module.SUPPLIER, "delete", "Delete Supplier"),
    SUPPLIER_FIND_ONE(Module.SUPPLIER, "single", "View Supplier"),
    SUPPLIER_FIND_ALL(Module.SUPPLIER, "list", "List Suppliers"),
    SUPPLIER_PAYMENT(Module.SUPPLIER, "payment", "Supplier Payment"),

    // Own KhataBook Permissions
    OWN_KHATA_BOOK_ONBOARDING(Module.OWN_KHATA_BOOK, "onboarding", "Onboard KhataBook"),
    OWN_KHATA_BOOK_UPDATE(Module.OWN_KHATA_BOOK, "update", "Update KhataBook"),
    OWN_KHATA_BOOK_DELETE(Module.OWN_KHATA_BOOK, "delete", "Delete KhataBook"),
    OWN_KHATA_BOOK_VIEW(Module.OWN_KHATA_BOOK, "view", "View KhataBook"),
    OWN_KHATA_BOOK_SWITCH(Module.OWN_KHATA_BOOK, "switch", "Switch Organization"),
    OWN_KHATA_BOOK_ALL_MEMBER(Module.OWN_KHATA_BOOK, "all:member", "List Members"),
    OWN_KHATA_BOOK_SELECTED(Module.OWN_KHATA_BOOK, "selected", "View Selected Member"),

    // Organization Permissions
    ORGANIZATION_List(Module.ORGANIZATION, "list", "List Organizations"),
    ORGANIZATION_SINGLE(Module.ORGANIZATION, "single", "View Organization"),
    ORGANIZATION_REGISTRATION(Module.ORGANIZATION, "registration", "Register Organization"),
    ORGANIZATION_ACTIVE(Module.ORGANIZATION, "user:active", "Activate / Deactivate Organization"),
    ORGANIZATION_SELECTED(Module.ORGANIZATION, "selected", "View Selected Organization"),
    ORGANIZATION_ROLE_CHANGE(Module.ORGANIZATION, "user:module_change", "Manage Organization Modules"),

    // Rental Module Permissions
    RENTAL_ADD(Module.RENTAL, "add", "Add Rental"),
    RENTAL_CREATE(Module.RENTAL, "create", "Create Rental"),
    RENTAL_GET_ALL(Module.RENTAL, "all", "All Rentals"),
    RENTAL_LIST(Module.RENTAL, "list", "List Rentals"),
    RENTAL_FIND_ONE(Module.RENTAL, "single", "View Rental"),
    RENTAL_UPDATE(Module.RENTAL, "update", "Update Rental"),
    RENTAL_DELETE(Module.RENTAL, "delete", "Delete Rental"),
    RENTAL_PAYMENT(Module.RENTAL, "payment", "Rental Payment"),

    // Staff Attendance Module Permissions
    STAFF_ATTENDANCE_CREATE(Module.STAFF_ATTENDANCE, "create", "Add Attendance"),
    STAFF_ATTENDANCE_UPDATE(Module.STAFF_ATTENDANCE, "update", "Update Attendance"),
    STAFF_ATTENDANCE_DELETE(Module.STAFF_ATTENDANCE, "delete", "Delete Attendance"),
    STAFF_ATTENDANCE_FIND_ONE(Module.STAFF_ATTENDANCE, "single", "View Attendance"),
    STAFF_ATTENDANCE_FIND_ALL(Module.STAFF_ATTENDANCE, "list", "List Attendance"),

    // Loan Module Permissions
    LOAN_CREATE(Module.LOAN_MANAGEMENT, "create", "Add Loan"),
    LOAN_UPDATE(Module.LOAN_MANAGEMENT, "update", "Update Loan"),
    LOAN_DELETE(Module.LOAN_MANAGEMENT, "delete", "Delete Loan"),
    LOAN_FIND_ONE(Module.LOAN_MANAGEMENT, "single", "View Loan"),
    LOAN_FIND_ALL(Module.LOAN_MANAGEMENT, "list", "List Loans"),
    LOAN_PAYMENT(Module.LOAN_MANAGEMENT, "payment", "Loan Payment"),
    LOAN_METRICS(Module.LOAN_MANAGEMENT, "metrics", "View Loan Metrics"),

    // Inventory Permissions
    INVENTORY_CATEGORY_ALL(Module.CATEGORY_MANAGEMENT, "all", "List Category"),
    INVENTORY_CATEGORY_ADD(Module.CATEGORY_MANAGEMENT, "add", "Add Category"),

    INVENTORY_PRODUCT_ALL(Module.PRODUCT_MANAGEMENT, "all", "List Product"),
    INVENTORY_PRODUCT_SINGLE(Module.PRODUCT_MANAGEMENT, "single", "View Product"),
    INVENTORY_PRODUCT_DELETE(Module.PRODUCT_MANAGEMENT, "delete", "Delete Product"),
    INVENTORY_PRODUCT_ADD(Module.PRODUCT_MANAGEMENT, "add", "Add Product"),
    INVENTORY_PRODUCT_UPDATE(Module.PRODUCT_MANAGEMENT, "edit", "Update Product"),

    SALES_BILL_GENERATION(Module.SALES_BILL_MANAGEMENT, "generate", "Generate Sales Bill"),
    SALES_BILL_ADD(Module.SALES_BILL_MANAGEMENT, "add", "Add Sales Bill"),
    SALES_BILL_GET_ALL(Module.SALES_BILL_MANAGEMENT, "all", "List Sales Bill"),
    SALES_BILL_GET_SINGLE(Module.SALES_BILL_MANAGEMENT, "single", "View Sales Bill"),
    SALES_BILL_UPDATE(Module.SALES_BILL_MANAGEMENT, "update", "Update Sales Bill"),

    PURCHASE_BILL_ADD(Module.PURCHASE_BILL_MANAGEMENT, "add", "Add Purchase Bill"),
    PURCHASE_BILL_GET_ALL(Module.PURCHASE_BILL_MANAGEMENT, "all", "List Purchase Bill"),
    PURCHASE_BILL_GENERATION(Module.PURCHASE_BILL_MANAGEMENT, "generate", "Generate Purchase Bill"),
    PURCHASE_BILL_GET_SINGLE(Module.PURCHASE_BILL_MANAGEMENT, "single", "View Purchase Bill"),
    PURCHASE_BILL_UPDATE(Module.PURCHASE_BILL_MANAGEMENT, "update", "Update Purchase Bill"),

    DEPOSIT_ADD(Module.DEPOSIT, "add", "Add Deposit"),
    DEPOSIT_GET(Module.DEPOSIT, "get", "View Deposit"),
    DEPOSIT_UPDATE(Module.DEPOSIT, "update", "Update Deposit"),
    DEPOSIT_DELETE(Module.DEPOSIT, "delete", "Delete Deposit"),

    // Income / Expense / Cashbook Permissions
    INCOME_CREATE(Module.INCOME, "create", "Add Income"),
    INCOME_UPDATE(Module.INCOME, "update", "Update Income"),
    INCOME_DELETE(Module.INCOME, "delete", "Delete Income"),
    INCOME_FIND_ALL(Module.INCOME, "list", "List Income"),

    EXPENSE_CREATE(Module.EXPENSE, "create", "Add Expense"),
    EXPENSE_UPDATE(Module.EXPENSE, "update", "Update Expense"),
    EXPENSE_DELETE(Module.EXPENSE, "delete", "Delete Expense"),
    EXPENSE_FIND_ALL(Module.EXPENSE, "list", "List Expenses"),

    CASHBOOK_CREATE(Module.CASHBOOK, "create", "Add Cashbook Entry"),
    CASHBOOK_UPDATE(Module.CASHBOOK, "update", "Update Cashbook Entry"),
    CASHBOOK_DELETE(Module.CASHBOOK, "delete", "Delete Cashbook Entry"),
    CASHBOOK_FIND_ALL(Module.CASHBOOK, "list", "List Cashbook"),

    // App Settings Permissions
    APP_SETTINGS_VIEW(Module.APP_SETTINGS, "view", "View App Settings"),
    APP_SETTINGS_UPDATE(Module.APP_SETTINGS, "update", "Update App Settings"),
    APP_SETTINGS_RESET(Module.APP_SETTINGS, "reset", "Reset App Settings"),

    // Recycle Bin Permissions
    RECYCLE_BIN_VIEW(Module.RECYCLE_BIN, "view", "View Recycle Bin"),
    RECYCLE_BIN_RESTORE(Module.RECYCLE_BIN, "restore", "Restore Deleted Items"),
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
