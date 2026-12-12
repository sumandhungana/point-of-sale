package com.puff.tech.onboarding.usecase.member.delete;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.core.utils.JsonUtils;
import com.puff.tech.onboarding.repository.MemberEntity;
import com.puff.tech.onboarding.repository.MemberRepository;
import com.puff.tech.onboarding.repository.UserInfoEntity;
import com.puff.tech.onboarding.repository.UserMemberEntity;
import com.puff.tech.onboarding.repository.UserMemberRepository;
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
import java.util.Objects;

@Singleton
public class DeleteOrganizationUC implements MonoUC<DeleteOrganizationUCRequest, DeleteOrganizationUCResponse> {

    private final MemberRepository memberRepository;
    private final UserMemberRepository userMemberRepository;
    private final RecycleBinRepository recycleBinRepository;

    public DeleteOrganizationUC(MemberRepository memberRepository,
                                UserMemberRepository userMemberRepository,
                                RecycleBinRepository recycleBinRepository) {
        this.memberRepository = memberRepository;
        this.userMemberRepository = userMemberRepository;
        this.recycleBinRepository = recycleBinRepository;
    }

    @Override
    @Transactional
    public Mono<DeleteOrganizationUCResponse> execute(DeleteOrganizationUCRequest request, UseCaseContext context) {
        if (context == null || !context.isAuthenticated()) {
            return Mono.error(new IllegalStateException("Unauthenticated request"));
        }
        if (request == null || request.id() == null) {
            return Mono.error(new IllegalArgumentException("Organization ID is required"));
        }

        Long currentMemberId = context.securityContext().memberId();
        String deletedBy = context.securityContext().subject();
        if (currentMemberId == null) {
            return Mono.error(new IllegalStateException("Active organization context is required"));
        }
        if (Objects.equals(request.id(), currentMemberId)) {
            return Mono.error(new IllegalStateException("Cannot move the currently logged-in organization to Recycle Bin"));
        }

        return Mono.from(memberRepository.findById(request.id()))
                .switchIfEmpty(Mono.error(new IllegalStateException("Organization not found with ID: " + request.id())))
                .flatMap(target -> {
                    if (target.getRefMemberId() != null && target.getRefMemberId() != 0L) {
                        return Mono.error(new IllegalStateException(
                                "This record is a branch KhataBook. Use Business Setting to delete Own KhataBooks."));
                    }
                    return recycleBinRepository
                            .existsByEntityTypeAndEntityIdAndRestoredFalse(RecycleBinEntityType.ORGANIZATION, target.getId())
                            .defaultIfEmpty(false)
                            .flatMap(alreadyDeleted -> {
                                if (Boolean.TRUE.equals(alreadyDeleted)) {
                                    return Mono.error(new IllegalStateException("Organization is already in the Recycle Bin"));
                                }
                                return userMemberRepository.findByMemberId(target.getId())
                                        .next()
                                        .defaultIfEmpty(new UserMemberEntity())
                                        .flatMap(userMember -> {
                                            RecycleBinEntity binEntry = buildRecycleBinEntry(
                                                    target,
                                                    userMember.getUser(),
                                                    currentMemberId,
                                                    deletedBy
                                            );
                                            return recycleBinRepository.save(binEntry)
                                                    .thenReturn(DeleteOrganizationUCResponse.builder()
                                                            .id(target.getId())
                                                            .message("Organization moved to Recycle Bin")
                                                            .build());
                                        });
                            });
                });
    }

    private static RecycleBinEntity buildRecycleBinEntry(
            MemberEntity target,
            UserInfoEntity primaryUser,
            Long parentMemberId,
            String deletedBy
    ) {
        MemberEntity parentMember = new MemberEntity();
        parentMember.setId(parentMemberId);

        RecycleBinEntity entry = new RecycleBinEntity();
        entry.setMember(parentMember);
        entry.setEntityType(RecycleBinEntityType.ORGANIZATION);
        entry.setEntityId(target.getId());
        entry.setTitle(truncate(target.getOrganizationName() != null ? target.getOrganizationName() : "Unnamed Organization", 255));
        entry.setSubtitle(truncate(target.getOrganizationType(), 255));
        entry.setBranch(truncate(target.getBranch(), 255));
        entry.setContactNumber(truncate(target.getOrganizationContactNumber(), 255));
        entry.setAddress(target.getOrganizationAddress());
        entry.setSnapshot(JsonUtils.toJsonString(toSnapshotMap(target, primaryUser)));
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

    private static Map<String, Object> toSnapshotMap(MemberEntity target, UserInfoEntity primaryUser) {
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("id", target.getId());
        snapshot.put("refMemberId", target.getRefMemberId());
        snapshot.put("organizationName", target.getOrganizationName());
        snapshot.put("panVatNumber", target.getPanVatNumber());
        snapshot.put("organizationType", target.getOrganizationType());
        snapshot.put("branch", target.getBranch());
        snapshot.put("organizationAddress", target.getOrganizationAddress());
        snapshot.put("organizationEmail", target.getOrganizationEmail());
        snapshot.put("organizationContactNumber", target.getOrganizationContactNumber());
        snapshot.put("notes", target.getNotes());
        snapshot.put("createdBy", target.getCreatedBy());
        snapshot.put("updatedBy", target.getUpdatedBy());
        snapshot.put("createdAt", target.getCreatedAt() != null ? target.getCreatedAt().toString() : null);
        snapshot.put("updatedAt", target.getUpdatedAt() != null ? target.getUpdatedAt().toString() : null);
        if (primaryUser != null) {
            snapshot.put("userId", primaryUser.getId());
            snapshot.put("userName", primaryUser.getUserName());
            snapshot.put("userEmail", primaryUser.getEmail());
            snapshot.put("roleId", primaryUser.getRole());
            snapshot.put("isActive", primaryUser.getEnable());
        }
        return snapshot;
    }
}
