package com.puff.tech.setting.usecase.billprint;

import com.puff.tech.core.usecases.UCRequest;
import io.micronaut.core.annotation.Nullable;
import io.micronaut.serde.annotation.Serdeable;

@Serdeable
public record UpdateBillPrintSettingsRequest(
        @Nullable String activeTemplate,
        @Nullable String printerType,
        @Nullable String premiumBill,
        @Nullable String thermalBill,
        @Nullable String basicBill,
        @Nullable String regularPrinterField1,
        @Nullable String regularPrinterField2,
        @Nullable String regularPrinterField3,
        @Nullable String thermalPrinterField1,
        @Nullable String thermalPrinterField2,
        @Nullable String thermalPrinterField3,
        @Nullable Boolean showCompanyName,
        @Nullable Boolean showCompanyLogo,
        @Nullable Boolean showAddress,
        @Nullable Boolean showEmail,
        @Nullable Boolean showPhone,
        @Nullable Boolean showPanVat,
        @Nullable String companyName,
        @Nullable String companyLogo,
        @Nullable String address,
        @Nullable String email,
        @Nullable String phone,
        @Nullable String panVat,
        @Nullable Boolean showAuthorizedSignature,
        @Nullable String authorizedSignatureText,
        @Nullable String changeSignature,
        @Nullable Boolean showTermsAndConditions,
        @Nullable String termsAndConditions,
        @Nullable String footerDisclaimer,
        @Nullable String paperSize,
        @Nullable String orientation,
        @Nullable String companyTextSize,
        @Nullable String invoiceTextSize,
        @Nullable Boolean showTaxBreakdown,
        @Nullable Boolean showPaymentMode,
        @Nullable Boolean showCustomerDetails
) implements UCRequest {
}
