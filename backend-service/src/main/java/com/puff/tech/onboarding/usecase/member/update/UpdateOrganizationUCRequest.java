package com.puff.tech.onboarding.usecase.member.update;

import com.puff.tech.core.usecases.UCRequest;
import io.micronaut.serde.annotation.Serdeable;
import lombok.Builder;

@Builder
@Serdeable
public record UpdateOrganizationUCRequest(
        Long id,
        String organizationName,
        String panVatNumber,
        String organizationType,
        String branch,
        String organizationAddress,
        String organizationEmail,
        String organizationContactNumber,
        String notes,
        Long userId,
        String roleId,
        Boolean isActive
) implements UCRequest {
}
