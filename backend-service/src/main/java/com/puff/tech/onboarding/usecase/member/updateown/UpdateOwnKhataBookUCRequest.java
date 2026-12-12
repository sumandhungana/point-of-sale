package com.puff.tech.onboarding.usecase.member.updateown;

import com.puff.tech.core.usecases.UCRequest;
import io.micronaut.serde.annotation.Serdeable;
import lombok.Builder;

@Builder
@Serdeable
public record UpdateOwnKhataBookUCRequest(
        Long id,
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
