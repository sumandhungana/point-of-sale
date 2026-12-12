package com.puff.tech.onboarding.usecase.user.delete;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.core.utils.JsonUtils;
import com.puff.tech.onboarding.repository.MemberEntity;
import com.puff.tech.onboarding.repository.MemberRepository;
import com.puff.tech.onboarding.repository.UserInfoEntity;
import com.puff.tech.onboarding.repository.UserInfoRepository;
import com.puff.tech.onboarding.service.UserAccountAccessService;
import com.puff.tech.recyclebin.enums.RecycleBinEntityType;
import com.puff.tech.recyclebin.repository.RecycleBinEntity;
import com.puff.tech.recyclebin.repository.RecycleBinRepository;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.usermanagement.repository.UserRoleRepository;
import io.micronaut.transaction.annotation.Transactional;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.Map;

@Singleton
public class DeleteUserUC implements MonoUC<DeleteUserUCRequest, DeleteUserUCResponse> {

    private final UserInfoRepository userInfoRepository;
    private final MemberRepository memberRepository;
    private final UserAccountAccessService userAccountAccessService;
    private final UserRoleRepository userRoleRepository;
    private final RecycleBinRepository recycleBinRepository;

    public DeleteUserUC(UserInfoRepository userInfoRepository,
                        MemberRepository memberRepository,
                        UserAccountAccessService userAccountAccessService,
                        UserRoleRepository userRoleRepository,
                        RecycleBinRepository recycleBinRepository) {
        this.userInfoRepository = userInfoRepository;
        this.memberRepository = memberRepository;
        this.userAccountAccessService = userAccountAccessService;
        this.userRoleRepository = userRoleRepository;
        this.recycleBinRepository = recycleBinRepository;
    }

    @Override
    @Transactional
    public Mono<DeleteUserUCResponse> execute(DeleteUserUCRequest request, UseCaseContext context) {
        if (context == null || !context.isAuthenticated()) {
            return Mono.error(new IllegalStateException("Unauthenticated request"));
        }
        if (request == null || request.id() == null) {
            return Mono.error(new IllegalArgumentException("User ID is required"));
        }

        Long currentMemberId = context.securityContext().memberId();
        String deletedBy = context.securityContext().subject();
        if (currentMemberId == null) {
            return Mono.error(new IllegalStateException("Active organization context is required"));
        }

        return userAccountAccessService.evaluateForTargetUser(request.id(), context)
                .flatMap(loaded -> {
                    if (!loaded.evaluation().deletable()) {
                        return Mono.error(new IllegalStateException(
                                loaded.evaluation().lockReason() != null
                                        ? loaded.evaluation().lockReason()
                                        : UserAccountAccessService.MAIN_USER_LOCK_REASON));
                    }
                    return recycleBinRepository
                            .existsByEntityTypeAndEntityIdAndRestoredFalse(RecycleBinEntityType.USER, request.id())
                            .defaultIfEmpty(false)
                            .flatMap(alreadyDeleted -> {
                                if (Boolean.TRUE.equals(alreadyDeleted)) {
                                    return Mono.error(new IllegalStateException("User is already in the Recycle Bin"));
                                }
                                return Mono.zip(
                                                Mono.from(userInfoRepository.findById(request.id()))
                                                        .switchIfEmpty(Mono.error(new IllegalStateException("User not found with ID: " + request.id()))),
                                                Mono.from(memberRepository.findById(currentMemberId))
                                                        .defaultIfEmpty(new MemberEntity())
                                        )
                                        .flatMap(tuple -> {
                                            UserInfoEntity target = tuple.getT1();
                                            MemberEntity linkedMember = tuple.getT2();
                                            return resolveRoleName(target.getRole())
                                                    .flatMap(roleDisplay -> {
                                                        RecycleBinEntity binEntry = buildRecycleBinEntry(
                                                                target,
                                                                linkedMember,
                                                                currentMemberId,
                                                                roleDisplay,
                                                                deletedBy
                                                        );
                                                        return recycleBinRepository.save(binEntry)
                                                                .thenReturn(DeleteUserUCResponse.builder()
                                                                        .id(target.getId())
                                                                        .message("User moved to Recycle Bin")
                                                                        .build());
                                                    });
                                        });
                            });
                });
    }

    private Mono<String> resolveRoleName(String roleValue) {
        if (roleValue == null || roleValue.isBlank()) {
            return Mono.just("User");
        }
        try {
            return userRoleRepository.findById(Integer.valueOf(roleValue.trim()))
                    .map(role -> role.getName() != null ? role.getName() : roleValue)
                    .defaultIfEmpty(roleValue)
                    .onErrorReturn(roleValue);
        } catch (NumberFormatException e) {
            return Mono.just(roleValue);
        }
    }

    private static RecycleBinEntity buildRecycleBinEntry(
            UserInfoEntity target,
            MemberEntity linkedMember,
            Long parentMemberId,
            String roleDisplay,
            String deletedBy
    ) {
        MemberEntity parentMember = new MemberEntity();
        parentMember.setId(parentMemberId);

        String orgBranch = linkedMember != null && linkedMember.getId() != null
                ? (linkedMember.getBranch() != null && !linkedMember.getBranch().isBlank()
                        ? linkedMember.getBranch()
                        : linkedMember.getOrganizationName())
                : null;

        RecycleBinEntity entry = new RecycleBinEntity();
        entry.setMember(parentMember);
        entry.setEntityType(RecycleBinEntityType.USER);
        entry.setEntityId(target.getId());
        entry.setTitle(truncate(
                target.getUserName() != null && !target.getUserName().isBlank()
                        ? target.getUserName()
                        : (target.getEmail() != null ? target.getEmail() : "Unnamed User"),
                255
        ));
        entry.setSubtitle(truncate("Role: " + roleDisplay, 255));
        entry.setBranch(truncate(orgBranch, 255));
        entry.setContactNumber(truncate(target.getPhoneNumber(), 255));
        entry.setAddress(target.getEmail());
        entry.setSnapshot(JsonUtils.toJsonString(toSnapshotMap(target, linkedMember, roleDisplay)));
        entry.setRestored(false);
        entry.setDeletedBy(truncate(deletedBy, 255));
        entry.setDeletedAt(Instant.now());
        return entry;
    }

    private static Map<String, Object> toSnapshotMap(
            UserInfoEntity target,
            MemberEntity member,
            String roleDisplay
    ) {
        Map<String, Object> snapshot = new LinkedHashMap<>();
        snapshot.put("id", target.getId());
        snapshot.put("userName", target.getUserName());
        snapshot.put("email", target.getEmail());
        snapshot.put("organizationEmail", target.getEmail());
        snapshot.put("phoneNumber", target.getPhoneNumber());
        snapshot.put("role", target.getRole());
        snapshot.put("roleName", roleDisplay);
        snapshot.put("isActive", target.getEnable());
        if (member != null) {
            snapshot.put("memberId", member.getId());
            snapshot.put("organizationName", member.getOrganizationName());
        }
        snapshot.put("createdBy", target.getCreatedBy());
        snapshot.put("updatedBy", target.getUpdatedBy());
        snapshot.put("createdAt", target.getCreatedAt() != null ? target.getCreatedAt().toString() : null);
        snapshot.put("updatedAt", target.getUpdatedAt() != null ? target.getUpdatedAt().toString() : null);
        return snapshot;
    }

    private static String truncate(String value, int maxLen) {
        if (value == null || value.length() <= maxLen) {
            return value;
        }
        return value.substring(0, maxLen);
    }
}
