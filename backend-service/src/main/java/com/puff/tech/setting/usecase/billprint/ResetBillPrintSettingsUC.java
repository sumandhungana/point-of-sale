package com.puff.tech.setting.usecase.billprint;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.core.usecases.UCRequest;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.setting.repository.BillPrintSettingsEntity;
import com.puff.tech.setting.repository.BillPrintSettingsRepository;
import io.micronaut.serde.annotation.Serdeable;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

@Singleton
public class ResetBillPrintSettingsUC implements MonoUC<ResetBillPrintSettingsUC.Request, BillPrintSettingsDto> {

    @Serdeable
    public record Request() implements UCRequest {}

    private final BillPrintSettingsRepository repository;

    public ResetBillPrintSettingsUC(BillPrintSettingsRepository repository) {
        this.repository = repository;
    }

    @Override
    public Mono<BillPrintSettingsDto> execute(Request request, UseCaseContext context) {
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
                .flatMap(existing -> {
                    BillPrintSettingsEntity fresh = BillPrintSettingsDto.createDefaultEntity(memberId);
                    fresh.setId(existing.getId());
                    fresh.setCreatedAt(existing.getCreatedAt());
                    fresh.setUpdatedBy(actor);
                    return repository.update(fresh);
                })
                .switchIfEmpty(Mono.defer(() -> {
                    BillPrintSettingsEntity fresh = BillPrintSettingsDto.createDefaultEntity(memberId);
                    fresh.setUpdatedBy(actor);
                    return repository.save(fresh);
                }))
                .map(BillPrintSettingsDto::from);
    }
}
