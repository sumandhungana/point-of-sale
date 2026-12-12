package com.puff.tech.onboarding.service;

import com.puff.tech.onboarding.repository.MemberEntity;
import com.puff.tech.onboarding.repository.MemberRepository;
import com.puff.tech.onboarding.repository.UserMemberRepository;
import com.puff.tech.recyclebin.enums.RecycleBinEntityType;
import com.puff.tech.recyclebin.repository.RecycleBinRepository;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.usermanagement.enums.Module;
import com.puff.tech.usermanagement.enums.Permission;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

import java.util.Collection;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.stream.Collectors;

/**
 * Central authorization and ownership rules for managing Own KhataBooks in Business Setting.
 *
 * <ul>
 *   <li>A root organization onboarded by Super Admin or self-registration ({@code refMemberId == 0} or {@code null})
 *       cannot be edited or deleted here.</li>
 *   <li>An Own KhataBook created via "Create Your Own KhataBook" ({@code refMemberId > 0}) can only be edited
 *       or deleted by an authorized user currently operating from its parent organization ({@code refMemberId == currentMemberId}).</li>
 *   <li>Users currently operating inside the Own KhataBook itself ({@code target.id == currentMemberId}) cannot
 *       edit or delete it.</li>
 *   <li>Users created with {@code ownKhataBookOnly = true} are strictly scoped to their Own KhataBook and
 *       never receive organization-wide or cross-KhataBook switch/onboarding/delete permissions.</li>
 * </ul>
 */
@Singleton
public class OwnKhataBookAccessService {

    public static final Set<String> RESTRICTED_OWN_KHATABOOK_ONLY_PERMISSIONS = Set.of(
            Permission.OWN_KHATA_BOOK_ONBOARDING.getValue(),
            Permission.OWN_KHATA_BOOK_SWITCH.getValue(),
            Permission.OWN_KHATA_BOOK_UPDATE.getValue(),
            Permission.OWN_KHATA_BOOK_DELETE.getValue()
    );

    public static boolean isModuleRestrictedForOwnKhataBookOnly(String moduleCode) {
        if (moduleCode == null || moduleCode.isBlank()) {
            return false;
        }
        return Module.ORGANIZATION.getCode().equalsIgnoreCase(moduleCode.trim());
    }

    public static boolean isPermissionRestrictedForOwnKhataBookOnly(String permissionValue) {
        if (permissionValue == null || permissionValue.isBlank()) {
            return false;
        }
        String normalized = permissionValue.trim();
        if (normalized.toLowerCase().startsWith(Module.ORGANIZATION.getCode().toLowerCase() + ":")) {
            return true;
        }
        return RESTRICTED_OWN_KHATABOOK_ONLY_PERMISSIONS.contains(normalized);
    }

    public static Set<String> filterPermissionsForOwnKhataBookOnly(Collection<String> permissions) {
        if (permissions == null || permissions.isEmpty()) {
            return Set.of();
        }
        return permissions.stream()
                .filter(Objects::nonNull)
                .filter(p -> !isPermissionRestrictedForOwnKhataBookOnly(p))
                .collect(Collectors.toCollection(LinkedHashSet::new));
    }

    public static List<String> filterPermissionListForOwnKhataBookOnly(Collection<String> permissions) {
        if (permissions == null || permissions.isEmpty()) {
            return List.of();
        }
        return permissions.stream()
                .filter(Objects::nonNull)
                .filter(p -> !isPermissionRestrictedForOwnKhataBookOnly(p))
                .distinct()
                .toList();
    }

    private final MemberRepository memberRepository;
    private final UserMemberRepository userMemberRepository;
    private final RecycleBinRepository recycleBinRepository;

    public OwnKhataBookAccessService(MemberRepository memberRepository,
                                     UserMemberRepository userMemberRepository,
                                     RecycleBinRepository recycleBinRepository) {
        this.memberRepository = memberRepository;
        this.userMemberRepository = userMemberRepository;
        this.recycleBinRepository = recycleBinRepository;
    }

    public record AccessEvaluation(boolean editable, boolean deletable, boolean currentSelected, String lockReason) {
    }

    public AccessEvaluation evaluate(MemberEntity target, Long currentMemberId) {
        if (target == null) {
            return new AccessEvaluation(false, false, false, "Organization not found");
        }

        boolean isOwnKhataBook = target.getRefMemberId() != null && target.getRefMemberId() > 0;
        boolean isCurrentSelected = Objects.equals(target.getId(), currentMemberId);

        if (!isOwnKhataBook) {
            return new AccessEvaluation(
                    false,
                    false,
                    isCurrentSelected,
                    "Primary organization (Super Admin / Self-Registered) cannot be edited or deleted"
            );
        }

        if (isCurrentSelected) {
            return new AccessEvaluation(
                    false,
                    false,
                    true,
                    "Cannot edit or delete this Own KhataBook while logged into it. Switch to the parent organization first."
            );
        }

        if (!Objects.equals(target.getRefMemberId(), currentMemberId)) {
            return new AccessEvaluation(
                    false,
                    false,
                    false,
                    "Only users from the parent organization can edit or delete this Own KhataBook"
            );
        }

        return new AccessEvaluation(true, true, false, null);
    }

    public Mono<MemberEntity> loadManageableOwnKhataBook(Long targetMemberId, UseCaseContext context) {
        if (context == null || !context.isAuthenticated()) {
            return Mono.error(new IllegalStateException("Unauthenticated request"));
        }
        if (targetMemberId == null || targetMemberId <= 0) {
            return Mono.error(new IllegalArgumentException("Valid KhataBook ID is required"));
        }

        Long currentMemberId = context.securityContext().memberId();
        Long userId = parseUserId(context.securityContext().userId());
        if (currentMemberId == null || userId == null) {
            return Mono.error(new IllegalStateException("Active organization and user context are required"));
        }

        return userMemberRepository.existsByUserIdAndMemberId(userId, currentMemberId)
                .defaultIfEmpty(false)
                .flatMap(linkedToCurrent -> {
                    if (!Boolean.TRUE.equals(linkedToCurrent)) {
                        return Mono.error(new IllegalStateException("You are not linked to the active organization"));
                    }
                    return Mono.from(memberRepository.findById(targetMemberId))
                            .switchIfEmpty(Mono.error(new IllegalStateException("Own KhataBook not found with ID: " + targetMemberId)));
                })
                .flatMap(target -> recycleBinRepository
                        .existsByEntityTypeAndEntityIdAndRestoredFalse(RecycleBinEntityType.KHATABOOK, target.getId())
                        .defaultIfEmpty(false)
                        .flatMap(inRecycleBin -> {
                            if (Boolean.TRUE.equals(inRecycleBin)) {
                                return Mono.error(new IllegalStateException(
                                        "This Own KhataBook is currently in the Recycle Bin"));
                            }
                            AccessEvaluation evaluation = evaluate(target, currentMemberId);
                            if (!evaluation.editable()) {
                                return Mono.error(new IllegalStateException(evaluation.lockReason()));
                            }
                            return Mono.just(target);
                        }));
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
