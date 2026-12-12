package com.puff.tech.onboarding.usecase.member.updateown;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.onboarding.repository.MemberEntity;
import com.puff.tech.onboarding.repository.MemberRepository;
import com.puff.tech.onboarding.service.OwnKhataBookAccessService;
import com.puff.tech.onboarding.usecase.member.getall.GetUserWiseAllMemberUCResponse;
import com.puff.tech.security.UseCaseContext;
import io.micronaut.transaction.annotation.Transactional;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

@Singleton
public class UpdateOwnKhataBookUC implements MonoUC<UpdateOwnKhataBookUCRequest, GetUserWiseAllMemberUCResponse> {

    private final MemberRepository memberRepository;
    private final OwnKhataBookAccessService ownKhataBookAccessService;

    public UpdateOwnKhataBookUC(MemberRepository memberRepository,
                                OwnKhataBookAccessService ownKhataBookAccessService) {
        this.memberRepository = memberRepository;
        this.ownKhataBookAccessService = ownKhataBookAccessService;
    }

    @Override
    @Transactional
    public Mono<GetUserWiseAllMemberUCResponse> execute(UpdateOwnKhataBookUCRequest request, UseCaseContext context) {
        if (request == null || request.id() == null) {
            return Mono.error(new IllegalArgumentException("Own KhataBook ID is required"));
        }
        if (request.organizationName() == null || request.organizationName().isBlank()) {
            return Mono.error(new IllegalArgumentException("Organization name is required"));
        }
        if (request.organizationAddress() == null || request.organizationAddress().isBlank()) {
            return Mono.error(new IllegalArgumentException("Organization address is required"));
        }

        Long currentMemberId = context.securityContext().memberId();
        String updatedBy = context.securityContext().subject();

        return ownKhataBookAccessService.loadManageableOwnKhataBook(request.id(), context)
                .flatMap(member -> {
                    member.setOrganizationName(request.organizationName().trim());
                    member.setOrganizationAddress(request.organizationAddress().trim());
                    member.setOrganizationContactNumber(trimOrNull(request.organizationContactNumber()));
                    member.setOrganizationEmail(trimOrNull(request.organizationEmail()));
                    member.setPanVatNumber(trimOrNull(request.panVatNumber()));
                    member.setBranch(trimOrNull(request.branch()));
                    member.setOrganizationType(trimOrNull(request.organizationType()));
                    member.setNotes(trimOrNull(request.notes()));
                    member.setUpdatedBy(updatedBy);
                    return Mono.from(memberRepository.update(member));
                })
                .map(saved -> toResponse(saved, currentMemberId));
    }

    private static String trimOrNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private GetUserWiseAllMemberUCResponse toResponse(MemberEntity member, Long currentMemberId) {
        OwnKhataBookAccessService.AccessEvaluation evaluation =
                ownKhataBookAccessService.evaluate(member, currentMemberId);

        return GetUserWiseAllMemberUCResponse.builder()
                .id(member.getId())
                .referenceMemberId(member.getRefMemberId())
                .organizationName(member.getOrganizationName())
                .panVatNumber(member.getPanVatNumber())
                .organizationType(member.getOrganizationType())
                .branch(member.getBranch())
                .organizationAddress(member.getOrganizationAddress())
                .organizationEmail(member.getOrganizationEmail())
                .organizationContactNumber(member.getOrganizationContactNumber())
                .notes(member.getNotes())
                .createdAt(member.getCreatedAt())
                .createdBy(member.getCreatedBy())
                .updatedAt(member.getUpdatedAt())
                .updatedBy(member.getUpdatedBy())
                .editable(evaluation.editable())
                .deletable(evaluation.deletable())
                .currentSelected(evaluation.currentSelected())
                .lockReason(evaluation.lockReason())
                .build();
    }
}
