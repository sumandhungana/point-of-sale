package com.puff.tech.usermanagement.usecase.role;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.usermanagement.enums.Status;
import com.puff.tech.usermanagement.repository.UserPermissionEntity;
import com.puff.tech.usermanagement.repository.UserPermissionRepository;
import com.puff.tech.usermanagement.repository.UserRoleEntity;
import com.puff.tech.usermanagement.repository.UserRoleRepository;
import com.puff.tech.usermanagement.service.RoleAccessService;
import com.puff.tech.usermanagement.usecase.role.payload.AddUserRoleUCRequest;
import com.puff.tech.usermanagement.usecase.role.payload.AddUserRoleUCResponse;
import io.micronaut.transaction.annotation.Transactional;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

import java.util.List;

@Singleton
public class AddUserRoleUC implements MonoUC<AddUserRoleUCRequest, AddUserRoleUCResponse> {

    private final UserRoleRepository roleRepository;
    private final UserPermissionRepository permissionRepository;
    private final RoleAccessService roleAccessService;

    public AddUserRoleUC(UserRoleRepository roleRepository,
                         UserPermissionRepository permissionRepository,
                         RoleAccessService roleAccessService) {
        this.roleRepository = roleRepository;
        this.permissionRepository = permissionRepository;
        this.roleAccessService = roleAccessService;
    }

    @Override
    @Transactional
    public Mono<AddUserRoleUCResponse> execute(AddUserRoleUCRequest request, UseCaseContext context) {
        String name = request.name() == null ? "" : request.name().trim();
        if (name.isEmpty()) {
            return Mono.error(new IllegalArgumentException("Role name is required"));
        }

        return roleAccessService.resolveActorRole(context)
                .flatMap(actor -> {
                    Long memberId = context.securityContext().memberId();
                    // New roles always sit one level below the creator.
                    int newRoleOrder = roleAccessService.order(actor) + 1;
                    List<AddUserRoleUCRequest.PermissionRequest> permissions = roleAccessService.normalizeGrantable(
                            request.permissions(), actor, context.securityContext().permissions());

                    return roleAccessService.ensureNameAvailable(name, memberId, null)
                            .then(Mono.defer(() -> roleRepository.save(
                                    buildUserRoleEntity(name, request.description(), memberId, newRoleOrder))))
                            .flatMap(savedRole -> savePermissions(savedRole, permissions));
                })
                .map(savedRole -> AddUserRoleUCResponse.success(savedRole.getId()));
    }

    private UserRoleEntity buildUserRoleEntity(String name, String description, Long memberId, int roleOrder) {
        return UserRoleEntity.builder()
                .memberId(memberId)
                .name(name)
                .description(description == null ? null : description.trim())
                .status(Status.ACTIVE.name())
                .roleOrder(roleOrder)
                .build();
    }

    private Mono<UserRoleEntity> savePermissions(UserRoleEntity savedRole, List<AddUserRoleUCRequest.PermissionRequest> permissions) {
        if (permissions == null || permissions.isEmpty()) {
            return Mono.just(savedRole);
        }

        List<UserPermissionEntity> permissionEntities = permissions.stream()
                .map(pReq -> UserPermissionEntity.builder()
                        .role(savedRole)
                        .module(pReq.module())
                        .permissions(pReq.permissions())
                        .build())
                .toList();

        return permissionRepository.saveAll(permissionEntities)
                .then(Mono.just(savedRole));
    }
}
