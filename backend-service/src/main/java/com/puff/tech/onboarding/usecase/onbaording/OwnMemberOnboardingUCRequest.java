package com.puff.tech.onboarding.usecase.onbaording;

import com.puff.tech.core.usecases.UCRequest;
import io.micronaut.core.annotation.Nullable;
import io.micronaut.serde.annotation.Serdeable;

@Serdeable
public record OwnMemberOnboardingUCRequest(
        @Nullable String organizationEmail,
        String organizationName,
        @Nullable String panVatNumber,
        @Nullable String branch,
        @Nullable String organizationType,
        String organizationAddress,
        @Nullable String organizationPhoneNumber,
        @Nullable String notes,
        // Dedicated Own-KhataBook-only user credentials
        String userName,
        String gmail,
        @Nullable String phoneNumber,
        String password,
        @Nullable String role
) implements UCRequest {
}
