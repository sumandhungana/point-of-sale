package com.puff.tech.setting.usecase.billprint;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.core.usecases.UCRequest;
import com.puff.tech.onboarding.repository.MemberRepository;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.setting.repository.BillPrintSettingsEntity;
import com.puff.tech.setting.repository.BillPrintSettingsRepository;
import io.micronaut.serde.annotation.Serdeable;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

@Singleton
public class GetBillPrintSettingsUC implements MonoUC<GetBillPrintSettingsUC.Request, BillPrintSettingsDto> {

    @Serdeable
    public record Request() implements UCRequest {}

    private final BillPrintSettingsRepository repository;
    private final MemberRepository memberRepository;

    public GetBillPrintSettingsUC(
            BillPrintSettingsRepository repository,
            MemberRepository memberRepository
    ) {
        this.repository = repository;
        this.memberRepository = memberRepository;
    }

    @Override
    public Mono<BillPrintSettingsDto> execute(Request request, UseCaseContext context) {
        Long memberId = context != null && context.securityContext() != null
                ? context.securityContext().memberId()
                : null;
        if (memberId == null) {
            return Mono.just(BillPrintSettingsDto.from(BillPrintSettingsDto.createDefaultEntity(null)));
        }

        return repository.findByMember(memberId)
                .switchIfEmpty(Mono.from(memberRepository.findById(memberId))
                        .map(member -> {
                            BillPrintSettingsEntity entity = BillPrintSettingsDto.createDefaultEntity(memberId);
                            entity.setCompanyName(member.getOrganizationName());
                            entity.setAddress(member.getOrganizationAddress());
                            entity.setEmail(member.getOrganizationEmail());
                            entity.setPhone(member.getOrganizationContactNumber());
                            entity.setPanVat(member.getPanVatNumber());
                            return entity;
                        })
                        .defaultIfEmpty(BillPrintSettingsDto.createDefaultEntity(memberId)))
                .map(BillPrintSettingsDto::from);
    }
}
