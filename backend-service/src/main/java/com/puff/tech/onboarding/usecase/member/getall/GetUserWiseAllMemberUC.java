package com.puff.tech.onboarding.usecase.member.getall;

import com.puff.tech.core.usecases.FluxUC;
import com.puff.tech.onboarding.repository.MemberEntity;
import com.puff.tech.onboarding.repository.MemberRepository;
import com.puff.tech.onboarding.repository.UserInfoEntity;
import com.puff.tech.onboarding.repository.UserInfoRepository;
import com.puff.tech.onboarding.repository.UserMemberRepository;
import com.puff.tech.onboarding.service.OwnKhataBookAccessService;
import com.puff.tech.recyclebin.enums.RecycleBinEntityType;
import com.puff.tech.recyclebin.repository.RecycleBinEntity;
import com.puff.tech.recyclebin.repository.RecycleBinRepository;
import com.puff.tech.security.UseCaseContext;
import jakarta.inject.Inject;
import jakarta.inject.Singleton;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

@Singleton
public class GetUserWiseAllMemberUC implements FluxUC<GetUserWiseAllMemberUCRequest, GetUserWiseAllMemberUCResponse> {

    private final MemberRepository memberRepository;
    private final UserMemberRepository userMemberRepository;
    private final UserInfoRepository userInfoRepository;
    private final OwnKhataBookAccessService ownKhataBookAccessService;
    private final RecycleBinRepository recycleBinRepository;

    @Inject
    public GetUserWiseAllMemberUC(MemberRepository memberRepository,
                                  UserMemberRepository userMemberRepository,
                                  UserInfoRepository userInfoRepository,
                                  OwnKhataBookAccessService ownKhataBookAccessService,
                                  RecycleBinRepository recycleBinRepository) {
        this.memberRepository = memberRepository;
        this.userMemberRepository = userMemberRepository;
        this.userInfoRepository = userInfoRepository;
        this.ownKhataBookAccessService = ownKhataBookAccessService;
        this.recycleBinRepository = recycleBinRepository;
    }

    @Override
    public Flux<GetUserWiseAllMemberUCResponse> execute(GetUserWiseAllMemberUCRequest request, UseCaseContext context) {
        Long userId = Long.parseLong(context.securityContext().userId());
        Long currentMemberId = context.securityContext().memberId();

        Mono<Boolean> ownKhataBookOnlyMono = Mono.from(userInfoRepository.findById(userId))
                .map(u -> Boolean.TRUE.equals(u.getOwnKhataBookOnly()))
                .defaultIfEmpty(false);

        Flux<MemberEntity> linkedMembersFlux = userMemberRepository.findByUserId(userId)
                .filter(um -> Objects.nonNull(um.getMember()))
                .map(um -> um.getMember().getId())
                .filter(Objects::nonNull)
                .collectList()
                .flatMapMany(memberIds -> {
                    if (memberIds.isEmpty()) {
                        return Flux.empty();
                    }
                    return Flux.from(memberRepository.findByIdIn(memberIds));
                });

        return Mono.zip(
                        ownKhataBookOnlyMono,
                        recycleBinRepository.findByEntityTypeAndRestoredFalse(RecycleBinEntityType.KHATABOOK)
                                .map(RecycleBinEntity::getEntityId)
                                .filter(Objects::nonNull)
                                .collect(Collectors.toSet())
                )
                .flatMapMany(tuple -> {
                    boolean ownKhataBookOnly = Boolean.TRUE.equals(tuple.getT1());
                    Set<Long> deletedMemberIds = tuple.getT2();

                    Flux<MemberEntity> childMembersFlux = (!ownKhataBookOnly && currentMemberId != null)
                            ? memberRepository.findByRefMemberIdOrderByCreatedAtDesc(currentMemberId)
                            : Flux.empty();

                    return Flux.concat(linkedMembersFlux, childMembersFlux)
                            .collectList()
                            .flatMapIterable(members -> {
                                List<MemberEntity> scoped = ownKhataBookOnly
                                        ? members.stream()
                                                .filter(m -> m != null && Objects.equals(m.getId(), currentMemberId))
                                                .toList()
                                        : members;
                                return filterAndDeduplicate(scoped, deletedMemberIds);
                            });
                })
                .map(member -> toResponse(member, currentMemberId))
                .onErrorResume(err -> Flux.error(new Throwable("Failed to fetch members: " + err.getLocalizedMessage())));
    }

    private static List<MemberEntity> filterAndDeduplicate(List<MemberEntity> members, Set<Long> deletedMemberIds) {
        Map<Long, MemberEntity> unique = new LinkedHashMap<>();
        for (MemberEntity member : members) {
            if (member != null && member.getId() != null && !deletedMemberIds.contains(member.getId())) {
                unique.putIfAbsent(member.getId(), member);
            }
        }
        return new ArrayList<>(unique.values());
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
