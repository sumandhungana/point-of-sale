package com.puff.tech.onboarding.usecase.member.updateselected;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.onboarding.repository.MemberEntity;
import com.puff.tech.onboarding.repository.MemberRepository;
import com.puff.tech.onboarding.repository.UserMemberRepository;
import com.puff.tech.onboarding.usecase.member.get.GetSelectedMemberUCResponse;
import com.puff.tech.security.UseCaseContext;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

/**
 * Updates the business profile of the organization selected in the caller's token.
 * The member id always comes from the security context, never from the request,
 * and the caller must be linked to that member through user_members.
 */
@Singleton
public class UpdateSelectedMemberUC implements MonoUC<UpdateSelectedMemberUCRequest, GetSelectedMemberUCResponse> {

    private final MemberRepository memberRepository;
    private final UserMemberRepository userMemberRepository;

    public UpdateSelectedMemberUC(MemberRepository memberRepository,
                                  UserMemberRepository userMemberRepository) {
        this.memberRepository = memberRepository;
        this.userMemberRepository = userMemberRepository;
    }

    @Override
    public Mono<GetSelectedMemberUCResponse> execute(UpdateSelectedMemberUCRequest request, UseCaseContext context) {
        if (context == null || !context.isAuthenticated()) {
            return Mono.error(new IllegalStateException("Unauthenticated request"));
        }
        if (request == null || request.organizationName() == null || request.organizationName().isBlank()) {
            return Mono.error(new IllegalArgumentException("Organization name is required"));
        }
        if (request.organizationAddress() == null || request.organizationAddress().isBlank()) {
            return Mono.error(new IllegalArgumentException("Organization address is required"));
        }

        Long memberId = context.securityContext().memberId();
        Long userId = Long.parseLong(context.securityContext().userId());
        String updatedBy = context.securityContext().subject();

        return userMemberRepository.findByUserIdAndMemberId(userId, memberId)
                .switchIfEmpty(Mono.error(new IllegalStateException("You are not linked to organization " + memberId)))
                .flatMap(link -> Mono.from(memberRepository.findById(memberId)))
                .switchIfEmpty(Mono.error(new IllegalStateException("Organization not found: " + memberId)))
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
                .map(this::toResponse);
    }

    private static String trimOrNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private GetSelectedMemberUCResponse toResponse(MemberEntity member) {
        return GetSelectedMemberUCResponse.builder()
                .id(Math.toIntExact(member.getId()))
                .refMemberId(member.getRefMemberId())
                .organizationName(member.getOrganizationName())
                .organizationContactNumber(member.getOrganizationContactNumber())
                .organizationAddress(member.getOrganizationAddress())
                .organizationEmail(member.getOrganizationEmail())
                .organizationType(member.getOrganizationType())
                .panVatNumber(member.getPanVatNumber())
                .branch(member.getBranch())
                .notes(member.getNotes())
                .createdAt(member.getCreatedAt())
                .updatedAt(member.getUpdatedAt())
                .createdBy(member.getCreatedBy())
                .updatedBy(member.getUpdatedBy())
                .build();
    }
}
