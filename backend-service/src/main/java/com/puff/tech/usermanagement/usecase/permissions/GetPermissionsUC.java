package com.puff.tech.usermanagement.usecase.permissions;

import com.puff.tech.core.usecases.FluxUC;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.usermanagement.enums.Module;
import com.puff.tech.usermanagement.enums.Permission;
import com.puff.tech.usermanagement.repository.UserPermissionEntity;
import com.puff.tech.usermanagement.repository.UserRoleEntity;
import com.puff.tech.usermanagement.service.RoleAccessService;
import com.puff.tech.usermanagement.usecase.permissions.payload.GetPermissionsUCRequest;
import com.puff.tech.usermanagement.usecase.permissions.payload.GetPermissionsUCResponse;
import jakarta.inject.Singleton;
import reactor.core.publisher.Flux;

import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Lists the permissions the caller can hand out when creating or editing a role:
 * a Super Admin may grant every system permission; anyone else only what their own role holds
 * (the same rule {@link RoleAccessService#normalizeGrantable} enforces on save).
 */
@Singleton
public class GetPermissionsUC implements FluxUC<GetPermissionsUCRequest, GetPermissionsUCResponse> {

    private final RoleAccessService roleAccessService;

    public GetPermissionsUC(RoleAccessService roleAccessService) {
        this.roleAccessService = roleAccessService;
    }

    @Override
    public Flux<GetPermissionsUCResponse> execute(GetPermissionsUCRequest request, UseCaseContext context) {
        return roleAccessService.resolveActorRole(context)
                .flatMapMany(roleEntity -> roleAccessService.isSuperAdmin(roleEntity)
                        ? getPermissionsFromEnum()
                        : getPermissionsFromDatabase(roleEntity));
    }

    /**
     * Resolves permissions assigned to the role from the database entity, grouped by module.
     */
    private Flux<GetPermissionsUCResponse> getPermissionsFromDatabase(UserRoleEntity roleEntity) {
        List<UserPermissionEntity> permissions = roleEntity.getPermissions();
        if (permissions == null || permissions.isEmpty()) {
            return Flux.empty();
        }

        Map<String, LinkedHashSet<String>> groupedPermissions = new LinkedHashMap<>();
        for (UserPermissionEntity entity : permissions) {
            if (entity.getModule() == null || entity.getPermissions() == null) continue;
            groupedPermissions.computeIfAbsent(entity.getModule(), k -> new LinkedHashSet<>())
                    .addAll(entity.getPermissions());
        }

        return Flux.fromIterable(groupedPermissions.entrySet())
                .map(entry -> build(entry.getKey(), List.copyOf(entry.getValue())));
    }

    /**
     * Resolves all available system permissions grouped by module from the Enum,
     * in the Module enum's declaration order.
     */
    private Flux<GetPermissionsUCResponse> getPermissionsFromEnum() {
        Map<String, List<String>> groupedPermissions = Arrays.stream(Permission.values())
                .collect(Collectors.groupingBy(
                        permission -> permission.getModule().getCode(),
                        LinkedHashMap::new,
                        Collectors.mapping(Permission::getValue, Collectors.toList())
                ));

        return Flux.fromArray(Module.values())
                .map(Module::getCode)
                .filter(groupedPermissions::containsKey)
                .map(code -> build(code, groupedPermissions.get(code)));
    }

    private GetPermissionsUCResponse build(String module, List<String> permissions) {
        return GetPermissionsUCResponse.builder()
                .module(module)
                .moduleDisplayName(Module.getDisplayNameByCode(module))
                .permissions(permissions)
                .permissionDisplayNames(Permission.buildDisplayNameMap(permissions))
                .build();
    }
}
