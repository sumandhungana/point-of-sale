package com.puff.tech.setting.usecase.billprint;

import com.puff.tech.core.usecases.UCResponse;
import com.puff.tech.setting.repository.BillPrintSettingsEntity;
import io.micronaut.serde.annotation.Serdeable;

import java.time.Instant;

@Serdeable
public record BillPrintSettingsDto(
        Long id,
        Long memberId,
        String activeTemplate,
        String printerType,
        String premiumBill,
        String thermalBill,
        String basicBill,
        String regularPrinterField1,
        String regularPrinterField2,
        String regularPrinterField3,
        String thermalPrinterField1,
        String thermalPrinterField2,
        String thermalPrinterField3,
        Boolean showCompanyName,
        Boolean showCompanyLogo,
        Boolean showAddress,
        Boolean showEmail,
        Boolean showPhone,
        Boolean showPanVat,
        String companyName,
        String companyLogo,
        String address,
        String email,
        String phone,
        String panVat,
        Boolean showAuthorizedSignature,
        String authorizedSignatureText,
        String changeSignature,
        Boolean showTermsAndConditions,
        String termsAndConditions,
        String footerDisclaimer,
        String paperSize,
        String orientation,
        String companyTextSize,
        String invoiceTextSize,
        Boolean showTaxBreakdown,
        Boolean showPaymentMode,
        Boolean showCustomerDetails,
        String updatedBy,
        Instant createdAt,
        Instant updatedAt
) implements UCResponse {

    public static BillPrintSettingsDto from(BillPrintSettingsEntity e) {
        return new BillPrintSettingsDto(
                e.getId(),
                e.getMemberId(),
                e.getActiveTemplate(),
                e.getPrinterType(),
                e.getPremiumBill(),
                e.getThermalBill(),
                e.getBasicBill(),
                e.getRegularPrinterField1(),
                e.getRegularPrinterField2(),
                e.getRegularPrinterField3(),
                e.getThermalPrinterField1(),
                e.getThermalPrinterField2(),
                e.getThermalPrinterField3(),
                e.getShowCompanyName(),
                e.getShowCompanyLogo(),
                e.getShowAddress(),
                e.getShowEmail(),
                e.getShowPhone(),
                e.getShowPanVat(),
                e.getCompanyName(),
                e.getCompanyLogo(),
                e.getAddress(),
                e.getEmail(),
                e.getPhone(),
                e.getPanVat(),
                e.getShowAuthorizedSignature(),
                e.getAuthorizedSignatureText(),
                e.getChangeSignature(),
                e.getShowTermsAndConditions(),
                e.getTermsAndConditions(),
                e.getFooterDisclaimer(),
                e.getPaperSize(),
                e.getOrientation(),
                e.getCompanyTextSize(),
                e.getInvoiceTextSize(),
                e.getShowTaxBreakdown(),
                e.getShowPaymentMode(),
                e.getShowCustomerDetails(),
                e.getUpdatedBy(),
                e.getCreatedAt(),
                e.getUpdatedAt()
        );
    }

    public static BillPrintSettingsEntity createDefaultEntity(Long memberId) {
        BillPrintSettingsEntity defaults = new BillPrintSettingsEntity();
        defaults.setMemberId(memberId);
        return defaults;
    }
}
