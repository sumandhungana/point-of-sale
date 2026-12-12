package com.puff.tech.onboarding.usecase.member.deleteown;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.core.utils.JsonUtils;
import com.puff.tech.onboarding.repository.MemberEntity;
import com.puff.tech.onboarding.repository.MemberRepository;
import com.puff.tech.onboarding.service.OwnKhataBookAccessService;
import com.puff.tech.recyclebin.enums.RecycleBinEntityType;
import com.puff.tech.recyclebin.repository.RecycleBinEntity;
import com.puff.tech.recyclebin.repository.RecycleBinRepository;
import com.puff.tech.security.UseCaseContext;
import io.micronaut.transaction.annotation.Transactional;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Singleton
public class DeleteOwnKhataBookUC implements MonoUC<DeleteOwnKhataBookUCRequest, DeleteOwnKhataBookUCResponse> {

    private final MemberRepository memberRepository;
    private final RecycleBinRepository recycleBinRepository;
    private final OwnKhataBookAccessService ownKhataBookAccessService;

    public DeleteOwnKhataBookUC(MemberRepository memberRepository,
                                RecycleBinRepository recycleBinRepository,
                                OwnKhataBookAccessService ownKhataBookAccessService) {
        this.memberRepository = memberRepository;
        this.recycleBinRepository = recycleBinRepository;
        this.ownKhataBookAccessService = ownKhataBookAccessService;
    }

    @Override
    @Transactional
    public Mono<DeleteOwnKhataBookUCResponse> execute(DeleteOwnKhataBookUCRequest request, UseCaseContext context) {
        if (request == null || request.id() == null) {
            return Mono.error(new IllegalArgumentException("Own KhataBook ID is required"));
        }

        Long currentMemberId = context.securityContext().memberId();
        String deletedBy = context.securityContext().subject();

        return ownKhataBookAccessService.loadManageableOwnKhataBook(request.id(), context)
                .flatMap(target -> recycleBinRepository
                        .findByEntityTypeAndRestoredFalse(RecycleBinEntityType.KHATABOOK)
                        .map(item -> item.getEntityId())
                        .collect(Collectors.toSet())
                        .flatMap(deletedChildIds -> hasActiveChildKhataBook(target.getId(), deletedChildIds)
                                .flatMap(hasActiveChildren -> {
                                    if (Boolean.TRUE.equals(hasActiveChildren)) {
                                        return Mono.error(new IllegalStateException(
                                                "Cannot move '" + target.getOrganizationName()
                                                        + "' to Recycle Bin while it has active child KhataBooks."));
                                    }

                                    RecycleBinEntity binEntry = buildRecycleBinEntry(target, currentMemberId, deletedBy);
                                    return recycleBinRepository.save(binEntry)
                                            .thenReturn(DeleteOwnKhataBookUCResponse.builder()
                                                    .id(target.getId())
                                                    .message("Own KhataBook moved to Recycle Bin")
                                                    .build());
                                })));
    }

    private Mono<Boolean> hasActiveChildKhataBook(Long targetId, Set<Long> deletedIds) {
        return memberRepository.findByRefMemberIdOrderByCreatedAtDesc(targetId)
                .filter(child -> child.getId() != null && !deletedIds.contains(child.getId()))
                .hasElements();
    }

    private static RecycleBinEntity buildRecycleBinEntry(MemberEntity target, Long parentMemberId, String deletedBy) {
        MemberEntity parentMember = new MemberEntity();
        parentMember.setId(parentMemberId);

        RecycleBinEntity entry = new RecycleBinEntity();
        entry.setMember(parentMember);
        entry.setEntityType(RecycleBinEntityType.KHATABOOK);
        entry.setEntityId(target.getId());
        entry.setTitle(truncate(target.getOrganizationName() != null ? target.getOrganizationName() : "Unnamed KhataBook", 255));
        entry.setSubtitle(target.getOrganizationType());
        entry.setBranch(truncate(target.getBranch(), 255));
        entry.setContactNumber(truncate(target.getOrganizationContactNumber(), 255));
        entry.setAddress(target.getOrganizationAddress());
        entry.setSnapshot(JsonUtils.toJsonString(toSnapshotMap(target)));
        entry.setRestored(false);
        entry.setDeletedBy(truncate(deletedBy, 255));
        entry.setDeletedAt(Instant.now());
        return entry;
    }

    private static String truncate(String value, int maxLen) {
        if (value == null || value.length() <= maxLen) {
            return value;
        }
        return value.substring(0, maxLen);
    }

    private static Map<String, Object> toSnapshotMap(MemberEntity target) {
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("id", target.getId());
        snapshot.put("refMemberId", target.getRefMemberId());
        snapshot.put("organizationName", target.getOrganizationName());
        snapshot.put("panVatNumber", target.getPanVatNumber());
        snapshot.put("organizationType", target.getOrganizationType());
        snapshot.put("branch", target.getBranch());
        snapshot.put("organizationAddress", target.getOrganizationAddress());
        snapshot.put("notes", target.getNotes());
        snapshot.put("organizationContactNumber", target.getOrganizationContactNumber());
        snapshot.put("organizationEmail", target.getOrganizationEmail());
        snapshot.put("createdBy", target.getCreatedBy());
        snapshot.put("updatedBy", target.getUpdatedBy());
        snapshot.put("createdAt", target.getCreatedAt() != null ? target.getCreatedAt().toString() : null);
        snapshot.put("updatedAt", target.getUpdatedAt() != null ? target.getUpdatedAt().toString() : null);
        return snapshot;
    }
}
