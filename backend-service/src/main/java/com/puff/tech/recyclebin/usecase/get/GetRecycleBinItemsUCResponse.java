package com.puff.tech.recyclebin.usecase.get;

import com.puff.tech.core.usecases.UCResponse;
import io.micronaut.serde.annotation.Serdeable;
import lombok.Builder;

import java.time.Instant;

@Builder
@Serdeable
public record GetRecycleBinItemsUCResponse(
        Long id,
        Long memberId,
        String entityType,
        String entityTypeLabel,
        Long entityId,
        String title,
        String subtitle,
        String branch,
        String contactNumber,
        String address,
        String snapshot,
        String deletedBy,
        Instant deletedAt,
        boolean restorable
) implements UCResponse {
}
