package com.puff.tech.usermanagement.usecase.role;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.onboarding.repository.UserInfoRepository;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.usermanagement.repository.UserPermissionEntity;
import com.puff.tech.usermanagement.repository.UserPermissionRepository;
import com.puff.tech.usermanagement.repository.UserRoleEntity;
import com.puff.tech.usermanagement.repository.UserRoleRepository;
import com.puff.tech.usermanagement.service.RoleAccessService;
import com.puff.tech.usermanagement.usecase.role.payload.AddUserRoleUCRequest;
import com.puff.tech.usermanagement.usecase.role.payload.AddUserRoleUCResponse;
import com.puff.tech.usermanagement.usecase.role.payload.UpdateRolePermissionUCRequest;
import io.micronaut.transaction.annotation.Transactional;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

import java.util.ArrayList;
import java.util.List;

@Singleton
public class UpdateRolePermissionUC implements MonoUC<UpdateRolePermissionUCRequest, AddUserRoleUCResponse> {

    private final UserRoleRepository roleRepository;
    private final UserPermissionRepository permissionRepository;
    private final UserInfoRepository userInfoRepository;
    private final RoleAccessService roleAccessService;

    public UpdateRolePermissionUC(UserRoleRepository roleRepository,
                                  UserPermissionRepository permissionRepository,
                                  UserInfoRepository userInfoRepository,
                                  RoleAccessService roleAccessService) {
        this.roleRepository = roleRepository;
        this.permissionRepository = permissionRepository;
        this.userInfoRepository = userInfoRepository;
        this.roleAccessService = roleAccessService;
    }

    @Override
    @Transactional
    public Mono<AddUserRoleUCResponse> execute(UpdateRolePermissionUCRequest request, UseCaseContext context) {
        if (request.id() == null) {
            return Mono.error(new IllegalArgumentException("Role ID is required for update"));
        }
        if (request.name() != null && request.name().isBlank()) {
            return Mono.error(new IllegalArgumentException("Role name cannot be empty"));
        }

        Long memberId = context.securityContext().memberId();

        // 1. Fetch the role the caller may manage (same organization, lower level, not their own)
        return roleAccessService.resolveActorRole(context)
                .flatMap(actor -> roleAccessService.loadManageableRole(request.id().intValue(), actor, memberId)
                        .flatMap(existingRole -> {
                            // Only real permissions the caller holds can be granted
                            List<AddUserRoleUCRequest.PermissionRequest> permissions = request.permissions() == null
                                    ? null
                                    : roleAccessService.normalizeGrantable(
                                            request.permissions(), actor, context.securityContext().permissions());
                            Mono<Void> nameCheck = request.name() == null
                                    ? Mono.empty()
                                    : roleAccessService.ensureNameAvailable(request.name(), memberId, existingRole.getId());
                            return nameCheck.then(Mono.fromCallable(() -> applyChanges(existingRole, request, permissions)));
                        }))
                // 4. Save and update role entity
                .flatMap(roleRepository::update)
                .flatMap(updatedRole -> {
                    if (request.permissions() == null) {
                        return Mono.just(updatedRole);
                    }

                    // 5. Re-create permissions and update dependent users
                    return permissionRepository.deleteByRoleId(updatedRole.getId())
                            .then(permissionRepository.saveAll(updatedRole.getPermissions()).collectList())
                            .flatMap(savedPermissions -> {
                                // Extract newly generated permission IDs -> [5, 6, 7]
                                List<Integer> permissionIds = savedPermissions.stream()
                                        .map(UserPermissionEntity::getId)
                                        .toList();

                                String permissionJson = permissionIds.toString(); // Output format: "[5, 6, 7]"

                                // 6. Update permission column for all users assigned to this role ID
                                return updateUsersPermissionByRole(String.valueOf(updatedRole.getId()), permissionJson)
                                        .then(Mono.just(updatedRole));
                            });
                })
                .map(this::mapToResponse);
    }

    private UserRoleEntity applyChanges(UserRoleEntity existingRole,
                                        UpdateRolePermissionUCRequest request,
                                        List<AddUserRoleUCRequest.PermissionRequest> permissions) {
        // 2. Update role basic fields
        if (request.name() != null) {
            existingRole.setName(request.name().trim());
        }
        if (request.description() != null) {
            existingRole.setDescription(request.description().trim());
        }

        // 3. Clear existing child permissions if new list is provided
        if (permissions != null) {
            if (existingRole.getPermissions() != null) {
                existingRole.getPermissions().clear();
            } else {
                existingRole.setPermissions(new ArrayList<>());
            }

            // Map new permissions and bind parent reference
            List<UserPermissionEntity> newPermissions = permissions.stream()
                    .map(pReq -> UserPermissionEntity.builder()
                            .role(existingRole)
                            .module(pReq.module())
                            .permissions(pReq.permissions())
                            .build())
                    .toList();

            existingRole.getPermissions().addAll(newPermissions);
        }
        return existingRole;
    }

    private Mono<Void> updateUsersPermissionByRole(String roleId, String newPermissionsJson) {
        // Option A: If you added batch update directly in UserInfoRepository
        return userInfoRepository.updatePermissionByRole(roleId, newPermissionsJson).then();

        /*
        // Option B: If updating via reactive stream iterate (fallback if no bulk query method exists)
        return userInfoRepository.findByRole(roleId)
                .flatMap(user -> {
                    user.setPermission(newPermissionsJson);
                    return userInfoRepository.update(user);
                })
                .then();
        */
    }

    private AddUserRoleUCResponse mapToResponse(UserRoleEntity roleEntity) {

        return new AddUserRoleUCResponse(
                roleEntity.getId(),
               "Role And Permission Updated Successfully !!"
        );
    }
}
