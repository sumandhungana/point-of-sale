package com.puff.tech.usermanagement.usecase.role;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.onboarding.repository.UserInfoRepository;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.usermanagement.repository.UserPermissionRepository;
import com.puff.tech.usermanagement.repository.UserRoleRepository;
import com.puff.tech.usermanagement.service.RoleAccessService;
import com.puff.tech.usermanagement.usecase.role.payload.AddUserRoleUCResponse;
import com.puff.tech.usermanagement.usecase.role.payload.DeleteUserRoleUCRequest;
import io.micronaut.transaction.annotation.Transactional;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

/**
 * Deletes a role and its permission rows. Refused while any user is still assigned to it,
 * so nobody is left with a dangling role id.
 */
@Singleton
public class DeleteUserRoleUC implements MonoUC<DeleteUserRoleUCRequest, AddUserRoleUCResponse> {

    private final UserRoleRepository roleRepository;
    private final UserPermissionRepository permissionRepository;
    private final UserInfoRepository userInfoRepository;
    private final RoleAccessService roleAccessService;

    public DeleteUserRoleUC(UserRoleRepository roleRepository,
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
    public Mono<AddUserRoleUCResponse> execute(DeleteUserRoleUCRequest request, UseCaseContext context) {
        Long memberId = context.securityContext().memberId();

        return roleAccessService.resolveActorRole(context)
                .flatMap(actor -> roleAccessService.loadManageableRole(request.id(), actor, memberId))
                .flatMap(role -> userInfoRepository.countByRole(String.valueOf(role.getId()))
                        .defaultIfEmpty(0L)
                        .flatMap(userCount -> {
                            if (userCount > 0) {
                                return Mono.error(new IllegalStateException(
                                        userCount + " user(s) still have the role '" + role.getName()
                                                + "'. Assign them another role before deleting it."));
                            }
                            return permissionRepository.deleteByRoleId(role.getId())
                                    .then(roleRepository.deleteById(role.getId()))
                                    .thenReturn(new AddUserRoleUCResponse(role.getId(), "Role deleted successfully"));
                        }));
    }
}
