package com.puff.tech.setting.usecase.integration;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.core.usecases.UCRequest;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.setting.repository.IntegrationConfigRepository;
import io.micronaut.serde.annotation.Serdeable;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

@Singleton
public class ToggleIntegrationConfigUC implements MonoUC<ToggleIntegrationConfigUC.Request, IntegrationConfigDto> {

    public enum Action {
        TOGGLE_ACTIVE,
        SET_DEFAULT
    }

    @Serdeable
    public record Request(Long id, Action action) implements UCRequest {}

    private final IntegrationConfigRepository repository;

    public ToggleIntegrationConfigUC(IntegrationConfigRepository repository) {
        this.repository = repository;
    }

    @Override
    public Mono<IntegrationConfigDto> execute(Request request, UseCaseContext context) {
        Long memberId = context != null && context.securityContext() != null
                ? context.securityContext().memberId()
                : null;
        if (memberId == null || request == null || request.id() == null) {
            return Mono.error(new IllegalArgumentException("Configuration id and organization context are required"));
        }
        String actor = context.securityContext().subject() != null
                ? context.securityContext().subject()
                : "system";

        return repository.findByIdAndMemberId(request.id(), memberId)
                .switchIfEmpty(Mono.error(new IllegalArgumentException("Configuration not found")))
                .flatMap(entity -> {
                    entity.setUpdatedBy(actor);
                    if (request.action() == Action.SET_DEFAULT) {
                        entity.setIsDefault(true);
                        entity.setIsActive(true);
                        return repository.clearDefaultForCategoryExcept(memberId, entity.getCategory(), entity.getId())
                                .then(repository.update(entity));
                    } else {
                        boolean next = !Boolean.TRUE.equals(entity.getIsActive());
                        entity.setIsActive(next);
                        if (!next) {
                            entity.setIsDefault(false);
                        }
                        return repository.update(entity);
                    }
                })
                .map(IntegrationConfigDto::from);
    }
}
