package com.puff.tech.setting.repository;

import io.micronaut.core.annotation.Introspected;
import io.micronaut.core.annotation.Nullable;
import io.micronaut.data.annotation.DateCreated;
import io.micronaut.data.annotation.DateUpdated;
import io.micronaut.data.annotation.GeneratedValue;
import io.micronaut.data.annotation.Id;
import io.micronaut.data.annotation.MappedEntity;
import io.micronaut.data.annotation.MappedProperty;
import io.micronaut.serde.annotation.Serdeable;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

/**
 * Member-scoped Bills & Print Selling configuration.
 */
@Getter
@Setter
@Serdeable
@Introspected
@MappedEntity(value = "bill_print_settings")
public class BillPrintSettingsEntity {

    @Id
    @GeneratedValue(GeneratedValue.Type.IDENTITY)
    private Long id;

    private Long memberId;

    /** PREMIUM | THERMAL | BASIC */
    private String activeTemplate = "PREMIUM";

    /** REGULAR | THERMAL */
    private String printerType = "REGULAR";

    @Nullable
    private String premiumBill = "Tax Invoice";

    @Nullable
    private String thermalBill = "Thermal Receipt";

    @Nullable
    private String basicBill = "Standard Bill";

    @Nullable
    private String regularPrinterField1;

    @Nullable
    private String regularPrinterField2;

    @Nullable
    private String regularPrinterField3;

    @Nullable
    private String thermalPrinterField1;

    @Nullable
    private String thermalPrinterField2;

    @Nullable
    private String thermalPrinterField3;

    private Boolean showCompanyName = true;
    private Boolean showCompanyLogo = true;
    private Boolean showAddress = true;
    private Boolean showEmail = true;
    private Boolean showPhone = true;
    private Boolean showPanVat = true;

    @Nullable
    private String companyName;

    @Nullable
    @MappedProperty(definition = "TEXT")
    private String companyLogo;

    @Nullable
    private String address;

    @Nullable
    private String email;

    @Nullable
    private String phone;

    @Nullable
    private String panVat;

    private Boolean showAuthorizedSignature = true;

    @Nullable
    private String authorizedSignatureText = "Authorized Signatory";

    @Nullable
    private String changeSignature = "Customer Signature";

    private Boolean showTermsAndConditions = true;

    @Nullable
    @MappedProperty(definition = "TEXT")
    private String termsAndConditions =
            "1. Computer-generated invoice, valid without signature.\n" +
            "2. Goods received/sold as per standards.\n" +
            "3. Thank you for your business!";

    @Nullable
    private String footerDisclaimer = "Thank you for doing business with us!";

    /** a4 | a5 | letter | 80mm | 58mm */
    private String paperSize = "a4";

    /** portrait | landscape */
    private String orientation = "portrait";

    /** small | medium | large */
    private String companyTextSize = "medium";

    /** small | medium | large */
    private String invoiceTextSize = "medium";

    private Boolean showTaxBreakdown = true;
    private Boolean showPaymentMode = true;
    private Boolean showCustomerDetails = true;

    @Nullable
    private String updatedBy;

    @DateCreated
    private Instant createdAt;

    @DateUpdated
    private Instant updatedAt;
}
