package com.puff.tech.setting.usecase.integration;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.core.usecases.UCRequest;
import com.puff.tech.core.usecases.UCResponse;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.setting.repository.IntegrationConfigRepository;
import io.micronaut.serde.annotation.Serdeable;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

@Singleton
public class DeleteIntegrationConfigUC implements MonoUC<DeleteIntegrationConfigUC.Request, DeleteIntegrationConfigUC.Response> {

    @Serdeable
    public record Request(Long id) implements UCRequest {}

    @Serdeable
    public record Response(String message, Long id) implements UCResponse {}

    private final IntegrationConfigRepository repository;

    public DeleteIntegrationConfigUC(IntegrationConfigRepository repository) {
        this.repository = repository;
    }

    @Override
    public Mono<Response> execute(Request request, UseCaseContext context) {
        Long memberId = context != null && context.securityContext() != null
                ? context.securityContext().memberId()
                : null;
        if (memberId == null || request == null || request.id() == null) {
            return Mono.error(new IllegalArgumentException("Configuration id and organization context are required"));
        }

        return repository.findByIdAndMemberId(request.id(), memberId)
                .switchIfEmpty(Mono.error(new IllegalArgumentException("Configuration not found")))
                .flatMap(entity -> repository.deleteById(entity.getId())
                        .thenReturn(new Response("Configuration deleted successfully", entity.getId())));
    }
}
