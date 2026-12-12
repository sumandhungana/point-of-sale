package com.puff.tech.recyclebin.usecase.restore;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.onboarding.repository.MemberRepository;
import com.puff.tech.onboarding.repository.UserInfoRepository;
import com.puff.tech.onboarding.repository.UserMemberRepository;
import com.puff.tech.recyclebin.enums.RecycleBinEntityType;
import com.puff.tech.recyclebin.repository.RecycleBinEntity;
import com.puff.tech.recyclebin.repository.RecycleBinRepository;
import com.puff.tech.security.UseCaseContext;
import io.micronaut.transaction.annotation.Transactional;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

import java.time.Instant;

@Singleton
public class RestoreRecycleBinItemUC implements MonoUC<RestoreRecycleBinItemUCRequest, RestoreRecycleBinItemUCResponse> {

    private final RecycleBinRepository recycleBinRepository;
    private final MemberRepository memberRepository;
    private final UserMemberRepository userMemberRepository;
    private final UserInfoRepository userInfoRepository;

    public RestoreRecycleBinItemUC(RecycleBinRepository recycleBinRepository,
                                   MemberRepository memberRepository,
                                   UserMemberRepository userMemberRepository,
                                   UserInfoRepository userInfoRepository) {
        this.recycleBinRepository = recycleBinRepository;
        this.memberRepository = memberRepository;
        this.userMemberRepository = userMemberRepository;
        this.userInfoRepository = userInfoRepository;
    }

    @Override
    @Transactional
    public Mono<RestoreRecycleBinItemUCResponse> execute(RestoreRecycleBinItemUCRequest request, UseCaseContext context) {
        if (context == null || !context.isAuthenticated()) {
            return Mono.error(new IllegalStateException("Unauthenticated request"));
        }
        if (request == null || request.id() == null) {
            return Mono.error(new IllegalArgumentException("Recycle Bin item ID is required"));
        }

        Long memberId = context.securityContext().memberId();
        Long userId = parseUserId(context.securityContext().userId());
        String restoredBy = context.securityContext().subject();
        if (memberId == null || userId == null) {
            return Mono.error(new IllegalStateException("Active organization and user context are required"));
        }

        return userMemberRepository.existsByUserIdAndMemberId(userId, memberId)
                .defaultIfEmpty(false)
                .flatMap(linked -> {
                    if (!Boolean.TRUE.equals(linked)) {
                        return Mono.error(new IllegalStateException("You are not linked to the active organization"));
                    }
                    return recycleBinRepository.findByIdAndMemberIdAndRestoredFalse(request.id(), memberId)
                            .switchIfEmpty(Mono.error(new IllegalStateException("Recycle Bin item not found or already restored")));
                })
                .flatMap(item -> restoreByType(item, restoredBy));
    }

    private Mono<RestoreRecycleBinItemUCResponse> restoreByType(RecycleBinEntity item, String restoredBy) {
        if (item.getEntityType() == RecycleBinEntityType.KHATABOOK
                || item.getEntityType() == RecycleBinEntityType.ORGANIZATION) {
            boolean isOrg = item.getEntityType() == RecycleBinEntityType.ORGANIZATION;
            String kindLabel = isOrg ? "Organization" : "Own KhataBook";
            return Mono.from(memberRepository.findById(item.getEntityId()))
                    .switchIfEmpty(Mono.error(new IllegalStateException(
                            "Underlying " + kindLabel + " record #" + item.getEntityId() + " no longer exists")))
                    .flatMap(member -> {
                        member.setUpdatedBy(restoredBy);
                        return Mono.from(memberRepository.update(member));
                    })
                    .flatMap(member -> markRestored(
                            item,
                            restoredBy,
                            kindLabel + " '" + item.getTitle() + "' restored successfully"
                    ));
        }

        if (item.getEntityType() == RecycleBinEntityType.USER) {
            return Mono.from(userInfoRepository.findById(item.getEntityId()))
                    .switchIfEmpty(Mono.error(new IllegalStateException(
                            "Underlying User record #" + item.getEntityId() + " no longer exists")))
                    .flatMap(user -> {
                        user.setUpdatedBy(restoredBy);
                        return Mono.from(userInfoRepository.update(user));
                    })
                    .flatMap(user -> markRestored(
                            item,
                            restoredBy,
                            "User '" + item.getTitle() + "' restored successfully"
                    ));
        }

        String label = item.getEntityType() != null ? item.getEntityType().getDisplayName() : "item";
        return Mono.error(new IllegalStateException("Restore for " + label + " is not yet available"));
    }

    private Mono<RestoreRecycleBinItemUCResponse> markRestored(RecycleBinEntity item, String restoredBy, String message) {
        item.setRestored(true);
        item.setRestoredBy(restoredBy);
        item.setRestoredAt(Instant.now());
        return recycleBinRepository.update(item)
                .map(saved -> RestoreRecycleBinItemUCResponse.builder()
                        .id(saved.getId())
                        .entityId(saved.getEntityId())
                        .entityType(saved.getEntityType() != null ? saved.getEntityType().name() : null)
                        .message(message)
                        .build());
    }

    private static Long parseUserId(String userIdStr) {
        if (userIdStr == null || userIdStr.isBlank()) {
            return null;
        }
        try {
            return Long.parseLong(userIdStr.trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
