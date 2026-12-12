package com.puff.tech.onboarding.usecase.member.update;

import com.puff.tech.core.usecases.UCResponse;
import io.micronaut.serde.annotation.Serdeable;
import lombok.Builder;

@Builder
@Serdeable
public record UpdateOrganizationUCResponse(
        Long id,
        String organizationName,
        String panVatNumber,
        String organizationType,
        String branch,
        String organizationAddress,
        String organizationEmail,
        String organizationContactNumber,
        String notes,
        String roleId,
        String roleName,
        Boolean isActive,
        String message
) implements UCResponse {
}
