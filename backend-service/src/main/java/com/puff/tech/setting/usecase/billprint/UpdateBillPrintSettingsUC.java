package com.puff.tech.setting.usecase.billprint;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.setting.repository.BillPrintSettingsEntity;
import com.puff.tech.setting.repository.BillPrintSettingsRepository;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

@Singleton
public class UpdateBillPrintSettingsUC implements MonoUC<UpdateBillPrintSettingsRequest, BillPrintSettingsDto> {

    private final BillPrintSettingsRepository repository;

    public UpdateBillPrintSettingsUC(BillPrintSettingsRepository repository) {
        this.repository = repository;
    }

    @Override
    public Mono<BillPrintSettingsDto> execute(UpdateBillPrintSettingsRequest req, UseCaseContext context) {
        Long memberId = context != null && context.securityContext() != null
                ? context.securityContext().memberId()
                : null;
        if (memberId == null) {
            return Mono.error(new IllegalArgumentException("Active organization context is required"));
        }
        String actor = context.securityContext().subject() != null
                ? context.securityContext().subject()
                : "system";

        return repository.findByMember(memberId)
                .defaultIfEmpty(BillPrintSettingsDto.createDefaultEntity(memberId))
                .flatMap(entity -> {
                    boolean isNew = entity.getId() == null;
                    entity.setMemberId(memberId);
                    entity.setUpdatedBy(actor);

                    if (req.activeTemplate() != null) entity.setActiveTemplate(req.activeTemplate().trim().toUpperCase());
                    if (req.printerType() != null) entity.setPrinterType(req.printerType().trim().toUpperCase());
                    if (req.premiumBill() != null) entity.setPremiumBill(req.premiumBill());
                    if (req.thermalBill() != null) entity.setThermalBill(req.thermalBill());
                    if (req.basicBill() != null) entity.setBasicBill(req.basicBill());

                    if (req.regularPrinterField1() != null) entity.setRegularPrinterField1(req.regularPrinterField1());
                    if (req.regularPrinterField2() != null) entity.setRegularPrinterField2(req.regularPrinterField2());
                    if (req.regularPrinterField3() != null) entity.setRegularPrinterField3(req.regularPrinterField3());

                    if (req.thermalPrinterField1() != null) entity.setThermalPrinterField1(req.thermalPrinterField1());
                    if (req.thermalPrinterField2() != null) entity.setThermalPrinterField2(req.thermalPrinterField2());
                    if (req.thermalPrinterField3() != null) entity.setThermalPrinterField3(req.thermalPrinterField3());

                    if (req.showCompanyName() != null) entity.setShowCompanyName(req.showCompanyName());
                    if (req.showCompanyLogo() != null) entity.setShowCompanyLogo(req.showCompanyLogo());
                    if (req.showAddress() != null) entity.setShowAddress(req.showAddress());
                    if (req.showEmail() != null) entity.setShowEmail(req.showEmail());
                    if (req.showPhone() != null) entity.setShowPhone(req.showPhone());
                    if (req.showPanVat() != null) entity.setShowPanVat(req.showPanVat());

                    if (req.companyName() != null) entity.setCompanyName(req.companyName());
                    if (req.companyLogo() != null) entity.setCompanyLogo(req.companyLogo());
                    if (req.address() != null) entity.setAddress(req.address());
                    if (req.email() != null) entity.setEmail(req.email());
                    if (req.phone() != null) entity.setPhone(req.phone());
                    if (req.panVat() != null) entity.setPanVat(req.panVat());

                    if (req.showAuthorizedSignature() != null) entity.setShowAuthorizedSignature(req.showAuthorizedSignature());
                    if (req.authorizedSignatureText() != null) entity.setAuthorizedSignatureText(req.authorizedSignatureText());
                    if (req.changeSignature() != null) entity.setChangeSignature(req.changeSignature());
                    if (req.showTermsAndConditions() != null) entity.setShowTermsAndConditions(req.showTermsAndConditions());
                    if (req.termsAndConditions() != null) entity.setTermsAndConditions(req.termsAndConditions());
                    if (req.footerDisclaimer() != null) entity.setFooterDisclaimer(req.footerDisclaimer());

                    if (req.paperSize() != null) entity.setPaperSize(req.paperSize().trim().toLowerCase());
                    if (req.orientation() != null) entity.setOrientation(req.orientation().trim().toLowerCase());
                    if (req.companyTextSize() != null) entity.setCompanyTextSize(req.companyTextSize().trim().toLowerCase());
                    if (req.invoiceTextSize() != null) entity.setInvoiceTextSize(req.invoiceTextSize().trim().toLowerCase());

                    if (req.showTaxBreakdown() != null) entity.setShowTaxBreakdown(req.showTaxBreakdown());
                    if (req.showPaymentMode() != null) entity.setShowPaymentMode(req.showPaymentMode());
                    if (req.showCustomerDetails() != null) entity.setShowCustomerDetails(req.showCustomerDetails());

                    return isNew ? repository.save(entity) : repository.update(entity);
                })
                .map(BillPrintSettingsDto::from);
    }
}
