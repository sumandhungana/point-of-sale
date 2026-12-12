package com.puff.tech.usermanagement.service;

import com.puff.tech.onboarding.repository.UserInfoEntity;
import com.puff.tech.onboarding.repository.UserInfoRepository;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.usermanagement.enums.Permission;
import com.puff.tech.usermanagement.repository.UserRoleEntity;
import com.puff.tech.usermanagement.repository.UserRoleRepository;
import com.puff.tech.usermanagement.usecase.role.payload.AddUserRoleUCRequest.PermissionRequest;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * Central rules for who may create, edit, delete or (de)activate roles.
 *
 * <ul>
 *   <li>The acting user's role is resolved from their user record (role id), not from a
 *       global role-name lookup, so equal role names in different organizations don't clash.</li>
 *   <li>A role can only be managed inside the caller's organization, never the caller's own
 *       role, and only if it sits strictly below the caller in the hierarchy (higher roleOrder).</li>
 *   <li>Only real {@link Permission} values can be granted, and a non-Super-Admin can only
 *       grant permissions they hold themselves.</li>
 * </ul>
 */
@Singleton
public class RoleAccessService {

    public static final int SUPER_ADMIN_ROLE_ORDER = 1;
    private static final int UNKNOWN_ORDER = 99;

    private final UserRoleRepository roleRepository;
    private final UserInfoRepository userInfoRepository;

    public RoleAccessService(UserRoleRepository roleRepository, UserInfoRepository userInfoRepository) {
        this.roleRepository = roleRepository;
        this.userInfoRepository = userInfoRepository;
    }

    /** Resolves the role of the user making the request. Errors if it cannot be determined. */
    public Mono<UserRoleEntity> resolveActorRole(UseCaseContext context) {
        if (context == null || !context.isAuthenticated()) {
            return Mono.error(new IllegalStateException("Unauthenticated request"));
        }
        var security = context.securityContext();

        Mono<UserRoleEntity> fromUserRecord = Mono.justOrEmpty(security.userId())
                .flatMap(id -> parseLong(id))
                .flatMap(id -> Mono.from(userInfoRepository.findById(id)))
                .mapNotNull(UserInfoEntity::getRole)
                .flatMap(RoleAccessService::parseInt)
                .flatMap(roleRepository::findById);

        // Fallback: match the role name from the token within the caller's organization only.
        Mono<UserRoleEntity> fromRoleName = Mono.justOrEmpty(security.roles())
                .filter(roles -> !roles.isEmpty())
                .map(List::getFirst)
                .flatMap(name -> roleRepository.findByMemberId(security.memberId())
                        .filter(r -> name.equals(r.getName()))
                        .next());

        return fromUserRecord
                .switchIfEmpty(fromRoleName)
                .switchIfEmpty(Mono.error(new IllegalStateException("Your role could not be resolved")));
    }

    public boolean isSuperAdmin(UserRoleEntity actor) {
        return actor != null && order(actor) == SUPER_ADMIN_ROLE_ORDER;
    }

    /** Loads a role and checks the actor may modify it. */
    public Mono<UserRoleEntity> loadManageableRole(Integer roleId, UserRoleEntity actor, Long memberId) {
        if (roleId == null) {
            return Mono.error(new IllegalArgumentException("Role ID is required"));
        }
        return roleRepository.findById(roleId)
                .switchIfEmpty(Mono.error(new IllegalArgumentException("Role not found with ID: " + roleId)))
                .flatMap(target -> {
                    String reason = denyReason(target, actor, memberId);
                    return reason == null ? Mono.just(target) : Mono.error(new IllegalStateException(reason));
                });
    }

    /** @return why the actor may not modify the target role, or {@code null} if allowed. */
    public String denyReason(UserRoleEntity target, UserRoleEntity actor, Long memberId) {
        if (actor == null) {
            return "Your role could not be resolved";
        }
        if (!Objects.equals(target.getMemberId(), memberId)) {
            return "This role belongs to another organization";
        }
        if (Objects.equals(target.getId(), actor.getId())) {
            return "You cannot modify your own role";
        }
        if (order(target) <= order(actor)) {
            return "You can only manage roles below your own level";
        }
        return null;
    }

    /** Errors if another role in the organization already uses this name (case-insensitive). */
    public Mono<Void> ensureNameAvailable(String name, Long memberId, Integer excludeRoleId) {
        String wanted = name.trim();
        return roleRepository.findByMemberId(memberId)
                .filter(r -> r.getName() != null
                        && r.getName().trim().equalsIgnoreCase(wanted)
                        && !Objects.equals(r.getId(), excludeRoleId))
                .hasElements()
                .flatMap(exists -> exists
                        ? Mono.error(new IllegalArgumentException("A role named '" + wanted + "' already exists"))
                        : Mono.empty());
    }

    /**
     * Validates and normalizes requested permissions: unknown values or module mismatches are
     * rejected, duplicates merged, empty groups dropped. Non-Super-Admins may only grant
     * permissions contained in {@code actorPermissions}.
     *
     * @throws IllegalArgumentException when a permission is invalid or not grantable
     */
    public List<PermissionRequest> normalizeGrantable(List<PermissionRequest> requested,
                                                      UserRoleEntity actor,
                                                      Collection<String> actorPermissions) {
        if (requested == null) {
            return List.of();
        }
        boolean superAdmin = isSuperAdmin(actor);
        Set<String> held = actorPermissions == null ? Set.of() : Set.copyOf(actorPermissions);

        Map<String, LinkedHashSet<String>> byModule = new LinkedHashMap<>();
        List<String> notGrantable = new ArrayList<>();

        for (PermissionRequest group : requested) {
            if (group == null || group.permissions() == null) continue;
            for (String value : group.permissions()) {
                Permission permission = Permission.fromValue(value)
                        .orElseThrow(() -> new IllegalArgumentException("Unknown permission: " + value));
                String moduleCode = permission.getModule().getCode();
                if (group.module() != null && !moduleCode.equals(group.module())) {
                    throw new IllegalArgumentException(
                            "Permission " + value + " does not belong to module " + group.module());
                }
                if (!superAdmin && !held.contains(permission.getValue())) {
                    notGrantable.add(permission.getValue());
                    continue;
                }
                byModule.computeIfAbsent(moduleCode, k -> new LinkedHashSet<>()).add(permission.getValue());
            }
        }

        if (!notGrantable.isEmpty()) {
            throw new IllegalArgumentException(
                    "You cannot grant permissions you do not have: " + String.join(", ", notGrantable));
        }

        return byModule.entrySet().stream()
                .map(e -> new PermissionRequest(e.getKey(), List.copyOf(e.getValue())))
                .toList();
    }

    public int order(UserRoleEntity role) {
        return role == null || role.getRoleOrder() == null ? UNKNOWN_ORDER : role.getRoleOrder();
    }

    private static Mono<Long> parseLong(String value) {
        try {
            return Mono.just(Long.parseLong(value.trim()));
        } catch (NumberFormatException e) {
            return Mono.empty();
        }
    }

    private static Mono<Integer> parseInt(String value) {
        try {
            return Mono.just(Integer.parseInt(value.trim()));
        } catch (NumberFormatException e) {
            return Mono.empty();
        }
    }
}
