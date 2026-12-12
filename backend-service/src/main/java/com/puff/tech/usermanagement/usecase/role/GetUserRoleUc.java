package com.puff.tech.usermanagement.usecase.role;

import com.puff.tech.core.usecases.FluxUC;
import com.puff.tech.onboarding.repository.UserInfoRepository;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.usermanagement.enums.Module;
import com.puff.tech.usermanagement.enums.Permission;
import com.puff.tech.usermanagement.repository.UserPermissionEntity;
import com.puff.tech.usermanagement.repository.UserPermissionRepository;
import com.puff.tech.usermanagement.repository.UserRoleEntity;
import com.puff.tech.usermanagement.repository.UserRoleRepository;
import com.puff.tech.usermanagement.service.RoleAccessService;
import com.puff.tech.usermanagement.usecase.role.payload.GetUserRoleUCRequest;
import com.puff.tech.usermanagement.usecase.role.payload.GetUserRoleUCResponse;
import jakarta.inject.Singleton;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.util.List;
import java.util.Optional;

@Singleton
public class GetUserRoleUc implements FluxUC<GetUserRoleUCRequest, GetUserRoleUCResponse> {

    private final UserRoleRepository roleRepository;
    private final UserPermissionRepository permissionRepository;
    private final UserInfoRepository userInfoRepository;
    private final RoleAccessService roleAccessService;

    public GetUserRoleUc(UserRoleRepository roleRepository,
                         UserPermissionRepository permissionRepository,
                         UserInfoRepository userInfoRepository,
                         RoleAccessService roleAccessService) {
        this.roleRepository = roleRepository;
        this.permissionRepository = permissionRepository;
        this.userInfoRepository = userInfoRepository;
        this.roleAccessService = roleAccessService;
    }

    @Override
    public Flux<GetUserRoleUCResponse> execute(GetUserRoleUCRequest request, UseCaseContext context) {
        Long memberId = context.securityContext().memberId();

        // If the caller's role can't be resolved, still list roles but mark them all read-only.
        Mono<Optional<UserRoleEntity>> actorMono = roleAccessService.resolveActorRole(context)
                .map(Optional::of)
                .onErrorReturn(Optional.empty())
                .cache();

        return actorMono.flatMapMany(actor -> roleRepository.findByMemberId(memberId)
                .flatMapSequential(role -> Mono.zip(
                                permissionRepository.findByRoleId(role.getId()).collectList(),
                                userInfoRepository.countByRole(String.valueOf(role.getId())).defaultIfEmpty(0L))
                        .map(tuple -> {
                            String lockReason = roleAccessService.denyReason(role, actor.orElse(null), memberId);
                            return toResponse(role, tuple.getT1(), tuple.getT2(), lockReason);
                        })));
    }

    private GetUserRoleUCResponse toResponse(UserRoleEntity role,
                                             List<UserPermissionEntity> permissions,
                                             Long userCount,
                                             String lockReason) {
        List<GetUserRoleUCResponse.PermissionResponse> permissionResponses = permissions.stream()
                .map(p -> new GetUserRoleUCResponse.PermissionResponse(
                        p.getId(),
                        p.getModule(),
                        Module.getDisplayNameByCode(p.getModule()),
                        p.getPermissions(),
                        Permission.buildDisplayNameMap(p.getPermissions())
                ))
                .toList();

        return new GetUserRoleUCResponse(
                role.getId(),
                role.getName(),
                role.getDescription(),
                role.getStatus(),
                role.getRoleOrder(),
                permissionResponses,
                role.getCreatedAt(),
                role.getUpdatedAt(),
                userCount,
                lockReason == null,
                lockReason
        );
    }
}
