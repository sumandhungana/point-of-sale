package com.puff.tech.usermanagement.usecase.role.payload;
import com.puff.tech.core.usecases.UCResponse;
import io.micronaut.core.annotation.Introspected;
import io.micronaut.serde.annotation.Serdeable;

import java.time.Instant;
import java.util.List;
import java.util.Map;

@Serdeable
@Introspected
public record GetUserRoleUCResponse(
        Integer id,
        String name,
        String description,
        String status,
        Integer roleOrder,
        List<PermissionResponse> permissions,
        Instant createdAt,
        Instant updatedAt,
        Long userCount,       // users currently assigned to this role
        Boolean editable,     // whether the caller may edit/delete/(de)activate it
        String lockReason     // why not, when editable is false
) implements UCResponse {

    @Serdeable
    @Introspected
    public record PermissionResponse(
            Integer id,
            String module,
            String moduleDisplayName,
            List<String> permissions,
            Map<String, String> permissionDisplayNames
    ) {}
}
