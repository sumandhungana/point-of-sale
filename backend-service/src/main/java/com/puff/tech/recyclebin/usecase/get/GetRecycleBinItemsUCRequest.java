package com.puff.tech.recyclebin.usecase.get;

import com.puff.tech.core.usecases.UCRequest;
import io.micronaut.serde.annotation.Serdeable;

@Serdeable
public record GetRecycleBinItemsUCRequest(String entityType) implements UCRequest {
}
