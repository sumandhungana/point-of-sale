package com.puff.tech.recyclebin.usecase.restore;

import com.puff.tech.core.usecases.UCRequest;
import io.micronaut.serde.annotation.Serdeable;

@Serdeable
public record RestoreRecycleBinItemUCRequest(Long id) implements UCRequest {
}
