package com.puff.tech.security;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.puff.tech.onboarding.repository.UserInfoEntity;
import com.puff.tech.onboarding.repository.UserInfoRepository;
import com.puff.tech.onboarding.repository.UserMemberRepository;
import com.puff.tech.onboarding.service.OwnKhataBookAccessService;
import com.puff.tech.usermanagement.enums.Permission;
import com.puff.tech.usermanagement.repository.UserPermissionEntity;
import com.puff.tech.usermanagement.repository.UserPermissionRepository;
import com.puff.tech.usermanagement.repository.UserRoleRepository;
import jakarta.inject.Inject;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

import java.util.*;
import java.util.stream.Collectors;

@Singleton
public class SecurityDataService {

    private final UserRoleRepository userRoleRepository;
    private final UserPermissionRepository userPermissionRepository;
    private final UserInfoRepository userInfoRepository;
    private static final ObjectMapper objectMapper = new ObjectMapper();
    private static final Long ADMIN_ROLE_ID = 1L;
    private static final int SUPER_ADMIN_ROLE_ORDER = 1; // Super Admin role is default created
    private static final int ADMIN_ROLE = 2; // Any role name that is created by Super Admin is considered as Admin Role
    private static final int USER_ROLE = 3; // Any role that is created by Admin is User Role (Name Can be anything)
    private final UserMemberRepository userMemberRepository;
    /** Super Admin (role order 1) always holds every permission, including ones added after its role was seeded. */
    private static final Set<String> ALL_PERMISSIONS = Arrays.stream(Permission.values())
            .map(Permission::getValue)
            .collect(Collectors.toUnmodifiableSet());

    @Inject
    public SecurityDataService(UserRoleRepository userRoleRepository,
                               UserPermissionRepository userPermissionRepository,
                               UserMemberRepository userMemberRepository,
                               UserInfoRepository userInfoRepository) {
        this.userRoleRepository = userRoleRepository;
        this.userPermissionRepository = userPermissionRepository;
        this.userMemberRepository = userMemberRepository;
        this.userInfoRepository = userInfoRepository;
    }

    public Mono<RolePermissionDetails> fetchSecurityDetails(Long roleId, String permissionIdsStr, Long memberId, String userId) {
        if (roleId == null || userId == null || userId.isBlank()) {
            return Mono.empty();
        }

        long parsedUserId;
        try {
            parsedUserId = Long.parseLong(userId.trim());
        } catch (NumberFormatException e) {
            return Mono.empty();
        }

        int intRoleId = roleId.intValue();
        List<Integer> permissionIds = parsePermissionIds(permissionIdsStr);

        Mono<UserInfoEntity> userMono = Mono.from(userInfoRepository.findById(parsedUserId))
                .filter(u -> Boolean.TRUE.equals(u.getEnable()));

        return userMono.flatMap(userInfo -> {
            boolean ownKhataBookOnly = Boolean.TRUE.equals(userInfo.getOwnKhataBookOnly());

            Mono<RolePermissionDetails> roleMono = userRoleRepository.findById(intRoleId)
                    .flatMap(userRole -> {
                        boolean isActive = "ACTIVE".equalsIgnoreCase(userRole.getStatus());
                        RolePermissionDetails details = new RolePermissionDetails(userRole.getName(), null, isActive);

                        int roleOrder = userRole.getRoleOrder() != null ? userRole.getRoleOrder() : USER_ROLE;

                        if (ownKhataBookOnly) {
                            // Own-KhataBook-only users are strictly bound to their assigned KhataBook member
                            // and never escalated to Super Admin global permissions.
                            if (memberId == null) {
                                return Mono.empty();
                            }
                            return userMemberRepository.existsByUserIdAndMemberId(parsedUserId, memberId)
                                    .filter(Boolean::booleanValue)
                                    .map(exists -> details);
                        }

                        // 1. Admin path: check existence, filter true, map to details
                        Mono<RolePermissionDetails> adminPath = Mono.just(roleOrder)
                                .filter(order -> order == ADMIN_ROLE)
                                .flatMap(order -> userMemberRepository.existsByUserIdAndMemberId(parsedUserId, memberId))
                                .filter(Boolean::booleanValue)
                                .map(exists -> details);

                        // 2. Standard role path (Super Admin or Standard User)
                        Mono<RolePermissionDetails> standardRolePath = Mono.just(roleOrder)
                                .filter(order -> order == SUPER_ADMIN_ROLE_ORDER || order >= USER_ROLE)
                                .map(order -> order == SUPER_ADMIN_ROLE_ORDER
                                        ? new RolePermissionDetails(details.roleName(), ALL_PERMISSIONS, details.enabled())
                                        : details);

                        // Chain paths using switchIfEmpty
                        return adminPath.switchIfEmpty(standardRolePath);
                    });

            // 2. Fetch Permissions using UserPermissionRepository based on roleId and permissionIds
            Mono<Set<String>> permissionsMono = fetchPermissions(intRoleId, permissionIds);

            // 3. Zip results into RolePermissionDetails
            return Mono.zip(roleMono, permissionsMono)
                    .map(tuple -> {
                        RolePermissionDetails details = tuple.getT1();
                        Set<String> permissions = tuple.getT2();
                        if (details.permissions() != null && !details.permissions().isEmpty()) {
                            Set<String> merged = new HashSet<>(permissions);
                            merged.addAll(details.permissions());
                            permissions = merged;
                        }

                        if (ownKhataBookOnly) {
                            permissions = OwnKhataBookAccessService.filterPermissionsForOwnKhataBookOnly(permissions);
                        }

                        return new RolePermissionDetails(
                                details.roleName(),
                                permissions,
                                details.enabled()
                        );
                    });
        });
    }

    private Mono<Set<String>> fetchPermissions(int roleId, List<Integer> permissionIds) {
        // Query UserPermissionRepository by roleId and optionally filter by permission IDs
        var permissionsFlux = permissionIds.isEmpty()
                ? userPermissionRepository.findByRoleId(roleId)
                : userPermissionRepository.findByRoleIdAndIdIn(roleId, permissionIds);

        return permissionsFlux
                .map(UserPermissionEntity::getPermissions)
                .filter(Objects::nonNull)
                .flatMapIterable(perms -> perms)
                .collect(Collectors.toSet())
                .defaultIfEmpty(Collections.emptySet());
    }

    private List<Integer> parsePermissionIds(String permissionIdsStr) {
        if (permissionIdsStr == null || permissionIdsStr.isBlank()) {
            return Collections.emptyList();
        }

        try {
            if (permissionIdsStr.trim().startsWith("[")) {
                return objectMapper.readValue(permissionIdsStr, new TypeReference<List<Integer>>() {});
            } else {
                return Arrays.stream(permissionIdsStr.split(","))
                        .map(String::trim)
                        .map(Integer::parseInt)
                        .collect(Collectors.toList());
            }
        } catch (Exception e) {
            return Collections.emptyList();
        }
    }
}
