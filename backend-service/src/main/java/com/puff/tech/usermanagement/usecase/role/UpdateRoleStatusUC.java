package com.puff.tech.usermanagement.usecase.role;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.usermanagement.enums.Status;
import com.puff.tech.usermanagement.repository.UserRoleRepository;
import com.puff.tech.usermanagement.service.RoleAccessService;
import com.puff.tech.usermanagement.usecase.role.payload.AddUserRoleUCResponse;
import com.puff.tech.usermanagement.usecase.role.payload.UpdateRoleStatusUCRequest;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

import java.util.Arrays;

/**
 * Activates or deactivates a role. Users holding an INACTIVE role are rejected on their next request.
 */
@Singleton
public class UpdateRoleStatusUC implements MonoUC<UpdateRoleStatusUCRequest, AddUserRoleUCResponse> {

    private final UserRoleRepository roleRepository;
    private final RoleAccessService roleAccessService;

    public UpdateRoleStatusUC(UserRoleRepository roleRepository, RoleAccessService roleAccessService) {
        this.roleRepository = roleRepository;
        this.roleAccessService = roleAccessService;
    }

    @Override
    public Mono<AddUserRoleUCResponse> execute(UpdateRoleStatusUCRequest request, UseCaseContext context) {
        String requested = request.status() == null ? "" : request.status().trim().toUpperCase();
        boolean valid = Arrays.stream(Status.values()).anyMatch(s -> s.name().equals(requested));
        if (!valid) {
            return Mono.error(new IllegalArgumentException("Status must be ACTIVE or INACTIVE"));
        }

        Long memberId = context.securityContext().memberId();
        return roleAccessService.resolveActorRole(context)
                .flatMap(actor -> roleAccessService.loadManageableRole(request.id(), actor, memberId))
                .flatMap(role -> roleRepository.updateStatus(role.getId(), requested)
                        .thenReturn(new AddUserRoleUCResponse(role.getId(),
                                "Role '" + role.getName() + "' is now " + requested)));
    }
}
