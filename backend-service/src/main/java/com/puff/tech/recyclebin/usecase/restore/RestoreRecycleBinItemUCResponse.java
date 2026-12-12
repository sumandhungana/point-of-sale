package com.puff.tech.recyclebin.usecase.restore;

import com.puff.tech.core.usecases.UCResponse;
import io.micronaut.serde.annotation.Serdeable;
import lombok.Builder;

@Builder
@Serdeable
public record RestoreRecycleBinItemUCResponse(
        Long id,
        Long entityId,
        String entityType,
        String message
) implements UCResponse {
}
