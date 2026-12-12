package com.puff.tech.onboarding.service;

import com.puff.tech.onboarding.repository.UserInfoEntity;
import com.puff.tech.onboarding.repository.UserMemberEntity;
import com.puff.tech.onboarding.repository.UserMemberRepository;
import com.puff.tech.security.UseCaseContext;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.Objects;

/**
 * Authorization rules distinguishing the primary ("Main") user of an organization
 * from secondary users created inside that organization via User Management:
 *
 * <ul>
 *   <li>Main User (earliest member link in the organization or onboarded via System / Self-Registration)
 *       is locked and cannot be edited or deleted.</li>
 *   <li>Created Users (added via User Management after onboarding) can be edited and soft-deleted
 *       to the Recycle Bin, except a user cannot delete their own currently logged-in account.</li>
 * </ul>
 */
@Singleton
public class UserAccountAccessService {

    public static final String MAIN_USER_LOCK_REASON =
            "Main user is locked and cannot be edited or deleted. Only created users can be edited or deleted.";

    private final UserMemberRepository userMemberRepository;

    public UserAccountAccessService(UserMemberRepository userMemberRepository) {
        this.userMemberRepository = userMemberRepository;
    }

    public record AccessEvaluation(
            boolean mainUser,
            boolean editable,
            boolean deletable,
            String lockReason
    ) {
    }

    public record LoadedUserLink(
            UserMemberEntity targetLink,
            AccessEvaluation evaluation
    ) {
    }

    public static Long findEarliestLinkId(List<UserMemberEntity> orgLinks) {
        if (orgLinks == null || orgLinks.isEmpty()) {
            return null;
        }
        return orgLinks.stream()
                .map(UserMemberEntity::getId)
                .filter(Objects::nonNull)
                .min(Long::compareTo)
                .orElse(null);
    }

    public AccessEvaluation evaluate(
            UserMemberEntity targetLink,
            Long earliestLinkId,
            Long currentUserId
    ) {
        UserInfoEntity targetUser = targetLink != null ? targetLink.getUser() : null;
        if (targetLink == null || targetUser == null || targetUser.getId() == null) {
            return new AccessEvaluation(false, false, false, "User record not found");
        }

        boolean isEarliestOrgLink = targetLink.getId() != null && Objects.equals(targetLink.getId(), earliestLinkId);
        boolean isSystemOrOnboarding =
                targetLink.getCreatedBy() == null
                        || isSystemCreator(targetLink.getCreatedBy())
                        || isSystemCreator(targetUser.getCreatedBy());

        if (isEarliestOrgLink || isSystemOrOnboarding) {
            return new AccessEvaluation(true, false, false, MAIN_USER_LOCK_REASON);
        }

        boolean isSelf = currentUserId != null && Objects.equals(targetUser.getId(), currentUserId);
        if (isSelf) {
            return new AccessEvaluation(
                    false,
                    true,
                    false,
                    "Cannot move your own currently logged-in account to Recycle Bin"
            );
        }

        return new AccessEvaluation(false, true, true, null);
    }

    public Mono<LoadedUserLink> evaluateForTargetUser(Long targetUserId, UseCaseContext context) {
        if (context == null || !context.isAuthenticated()) {
            return Mono.error(new IllegalStateException("Unauthenticated request"));
        }
        if (targetUserId == null) {
            return Mono.error(new IllegalArgumentException("User ID is required"));
        }

        Long memberId = context.securityContext().memberId();
        Long currentUserId = parseUserId(context.securityContext().userId());
        if (memberId == null) {
            return Mono.error(new IllegalStateException("Active organization context is required"));
        }

        return userMemberRepository.findByMemberId(memberId)
                .collectList()
                .flatMap(orgLinks -> {
                    Long earliestLinkId = findEarliestLinkId(orgLinks);
                    UserMemberEntity targetLink = orgLinks.stream()
                            .filter(link -> link.getUser() != null && Objects.equals(link.getUser().getId(), targetUserId))
                            .findFirst()
                            .orElse(null);

                    if (targetLink == null) {
                        return Mono.error(new IllegalStateException("User does not belong to the active organization"));
                    }

                    AccessEvaluation evaluation = evaluate(targetLink, earliestLinkId, currentUserId);
                    return Mono.just(new LoadedUserLink(targetLink, evaluation));
                });
    }

    private static boolean isSystemCreator(String createdBy) {
        if (createdBy == null || createdBy.isBlank()) {
            return false;
        }
        String normalized = createdBy.trim().toUpperCase();
        return "SYSTEM".equals(normalized) || "SELF_ONBOARDING".equals(normalized);
    }

    public static Long parseUserId(String userIdStr) {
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
