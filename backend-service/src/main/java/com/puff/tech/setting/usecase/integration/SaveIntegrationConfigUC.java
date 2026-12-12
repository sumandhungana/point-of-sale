package com.puff.tech.setting.usecase.integration;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.setting.repository.IntegrationConfigEntity;
import com.puff.tech.setting.repository.IntegrationConfigRepository;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

import java.util.Set;

@Singleton
public class SaveIntegrationConfigUC implements MonoUC<SaveIntegrationConfigRequest, IntegrationConfigDto> {

    private static final Set<String> VALID_CATEGORIES = Set.of("API", "SMS", "GMAIL");

    private final IntegrationConfigRepository repository;

    public SaveIntegrationConfigUC(IntegrationConfigRepository repository) {
        this.repository = repository;
    }

    @Override
    public Mono<IntegrationConfigDto> execute(SaveIntegrationConfigRequest request, UseCaseContext context) {
        Long memberId = context != null && context.securityContext() != null
                ? context.securityContext().memberId()
                : null;
        if (memberId == null) {
            return Mono.error(new IllegalArgumentException("Active organization context is required"));
        }
        if (request == null || request.name() == null || request.name().isBlank()) {
            return Mono.error(new IllegalArgumentException("Configuration name is required"));
        }

        String category = request.category() != null ? request.category().trim().toUpperCase() : "";
        if (!VALID_CATEGORIES.contains(category)) {
            return Mono.error(new IllegalArgumentException("Invalid category. Allowed: API, SMS, GMAIL"));
        }

        String actor = context.securityContext().subject() != null
                ? context.securityContext().subject()
                : "system";

        Mono<IntegrationConfigEntity> targetMono = request.id() != null
                ? repository.findByIdAndMemberId(request.id(), memberId)
                        .switchIfEmpty(Mono.error(new IllegalArgumentException("Configuration not found")))
                : Mono.fromSupplier(() -> {
                    IntegrationConfigEntity fresh = new IntegrationConfigEntity();
                    fresh.setMemberId(memberId);
                    fresh.setCreatedBy(actor);
                    return fresh;
                });

        return targetMono.flatMap(entity -> {
            boolean isNew = entity.getId() == null;
            entity.setCategory(category);
            entity.setName(request.name().trim());
            entity.setProvider(trimOrNull(request.provider()));
            entity.setEndpointUrl(trimOrNull(request.endpointUrl()));
            entity.setAuthType(trimOrNull(request.authType()));

            // Preserve stored secret values when omitted during update
            if (isNew || hasValue(request.apiKey())) {
                entity.setApiKey(trimOrNull(request.apiKey()));
            }
            if (isNew || hasValue(request.apiSecret())) {
                entity.setApiSecret(trimOrNull(request.apiSecret()));
            }
            if (isNew || hasValue(request.token())) {
                entity.setToken(trimOrNull(request.token()));
            }
            if (isNew || hasValue(request.password())) {
                entity.setPassword(trimOrNull(request.password()));
            }

            entity.setUsername(trimOrNull(request.username()));
            entity.setSenderId(trimOrNull(request.senderId()));
            entity.setReplyTo(trimOrNull(request.replyTo()));
            entity.setSmtpHost(
                    hasValue(request.smtpHost())
                            ? request.smtpHost().trim()
                            : ("GMAIL".equals(category) ? "smtp.gmail.com" : null)
            );
            entity.setSmtpPort(
                    request.smtpPort() != null
                            ? request.smtpPort()
                            : ("GMAIL".equals(category) ? 587 : null)
            );
            entity.setUseTls(request.useTls() != null ? request.useTls() : true);
            entity.setHttpMethod(
                    hasValue(request.httpMethod())
                            ? request.httpMethod().trim().toUpperCase()
                            : ("SMS".equals(category) ? "POST" : "GET")
            );
            entity.setHeadersJson(trimOrNull(request.headersJson()));
            entity.setTestTarget(trimOrNull(request.testTarget()));
            entity.setSampleMessage(trimOrNull(request.sampleMessage()));
            entity.setIsActive(request.isActive() != null ? request.isActive() : true);
            boolean makeDefault = Boolean.TRUE.equals(request.isDefault());
            entity.setIsDefault(makeDefault);
            entity.setNotes(trimOrNull(request.notes()));
            entity.setUpdatedBy(actor);

            Mono<IntegrationConfigEntity> saveMono = isNew
                    ? repository.save(entity)
                    : repository.update(entity);

            return saveMono.flatMap(saved -> {
                if (Boolean.TRUE.equals(saved.getIsDefault())) {
                    return repository.clearDefaultForCategoryExcept(memberId, category, saved.getId())
                            .thenReturn(saved);
                }
                return Mono.just(saved);
            });
        }).map(IntegrationConfigDto::from);
    }

    private static boolean hasValue(String s) {
        return s != null && !s.isBlank();
    }

    private static String trimOrNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }
}
