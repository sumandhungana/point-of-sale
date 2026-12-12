package com.puff.tech.usermanagement.usecase.permissions.payload;

import com.puff.tech.core.usecases.UCResponse;
import io.micronaut.serde.annotation.Serdeable;
import lombok.Builder;

import java.util.List;
import java.util.Map;

@Builder
@Serdeable
public record GetPermissionsUCResponse(
        String module,
        String moduleDisplayName,
        List<String> permissions,
        Map<String, String> permissionDisplayNames
) implements UCResponse {
}
