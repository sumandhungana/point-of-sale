package com.puff.tech.onboarding.usecase.member.updateselected;

import com.puff.tech.core.usecases.UCRequest;
import io.micronaut.serde.annotation.Serdeable;
import lombok.Builder;

/**
 * Business profile fields the signed-in user may edit for the organization (member)
 * that is currently selected in their token. Role and activation status are
 * intentionally not part of this request.
 */
@Builder
@Serdeable
public record UpdateSelectedMemberUCRequest(
        String organizationName,
        String organizationContactNumber,
        String organizationEmail,
        String panVatNumber,
        String branch,
        String organizationType,
        String organizationAddress,
        String notes
) implements UCRequest {
}
