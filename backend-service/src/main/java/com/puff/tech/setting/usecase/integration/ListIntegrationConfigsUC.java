package com.puff.tech.setting.usecase.integration;

import com.puff.tech.core.usecases.FluxUC;
import com.puff.tech.core.usecases.UCRequest;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.setting.repository.IntegrationConfigRepository;
import io.micronaut.core.annotation.Nullable;
import io.micronaut.serde.annotation.Serdeable;
import jakarta.inject.Singleton;
import reactor.core.publisher.Flux;

@Singleton
public class ListIntegrationConfigsUC implements FluxUC<ListIntegrationConfigsUC.Request, IntegrationConfigDto> {

    @Serdeable
    public record Request(@Nullable String category) implements UCRequest {}

    private final IntegrationConfigRepository repository;

    public ListIntegrationConfigsUC(IntegrationConfigRepository repository) {
        this.repository = repository;
    }

    @Override
    public Flux<IntegrationConfigDto> execute(Request request, UseCaseContext context) {
        Long memberId = context != null && context.securityContext() != null
                ? context.securityContext().memberId()
                : null;
        if (memberId == null) {
            return Flux.error(new IllegalArgumentException("Active organization context is required"));
        }

        String category = request != null && request.category() != null && !request.category().isBlank()
                ? request.category().trim().toUpperCase()
                : null;

        if (category != null) {
            return repository.findAllByMemberAndCategory(memberId, category)
                    .map(IntegrationConfigDto::from);
        }
        return repository.findAllByMember(memberId)
                .map(IntegrationConfigDto::from);
    }
}
