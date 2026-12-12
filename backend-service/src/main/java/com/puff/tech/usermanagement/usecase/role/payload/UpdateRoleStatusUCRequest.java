package com.puff.tech.usermanagement.usecase.role.payload;

import com.puff.tech.core.usecases.UCRequest;
import io.micronaut.serde.annotation.Serdeable;

/**
 * @param status ACTIVE or INACTIVE. Users on an INACTIVE role are rejected by the SecurityInterceptor.
 */
@Serdeable
public record UpdateRoleStatusUCRequest(Integer id, String status) implements UCRequest {
}
