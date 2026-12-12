package com.puff.tech.recyclebin.usecase.get;

import com.puff.tech.core.usecases.FluxUC;
import com.puff.tech.recyclebin.enums.RecycleBinEntityType;
import com.puff.tech.recyclebin.repository.RecycleBinEntity;
import com.puff.tech.recyclebin.repository.RecycleBinRepository;
import com.puff.tech.security.UseCaseContext;
import jakarta.inject.Singleton;
import reactor.core.publisher.Flux;

import java.util.Optional;

@Singleton
public class GetRecycleBinItemsUC implements FluxUC<GetRecycleBinItemsUCRequest, GetRecycleBinItemsUCResponse> {

    private final RecycleBinRepository recycleBinRepository;

    public GetRecycleBinItemsUC(RecycleBinRepository recycleBinRepository) {
        this.recycleBinRepository = recycleBinRepository;
    }

    @Override
    public Flux<GetRecycleBinItemsUCResponse> execute(GetRecycleBinItemsUCRequest request, UseCaseContext context) {
        if (context == null || !context.isAuthenticated()) {
            return Flux.error(new IllegalStateException("Unauthenticated request"));
        }

        Long memberId = context.securityContext().memberId();
        if (memberId == null) {
            return Flux.error(new IllegalStateException("Active organization is required"));
        }

        String rawType = request != null ? request.entityType() : null;
        if (rawType != null && !rawType.isBlank() && !"ALL".equalsIgnoreCase(rawType.trim())) {
            Optional<RecycleBinEntityType> parsedType = RecycleBinEntityType.fromString(rawType);
            if (parsedType.isEmpty()) {
                return Flux.error(new IllegalArgumentException("Unsupported Recycle Bin category: " + rawType));
            }
            return recycleBinRepository
                    .findByMemberIdAndEntityTypeAndRestoredFalseOrderByDeletedAtDesc(memberId, parsedType.get())
                    .map(this::toResponse);
        }

        return recycleBinRepository
                .findByMemberIdAndRestoredFalseOrderByDeletedAtDesc(memberId)
                .map(this::toResponse);
    }

    private GetRecycleBinItemsUCResponse toResponse(RecycleBinEntity entity) {
        RecycleBinEntityType type = entity.getEntityType();
        return GetRecycleBinItemsUCResponse.builder()
                .id(entity.getId())
                .memberId(entity.getMember() != null ? entity.getMember().getId() : null)
                .entityType(type != null ? type.name() : null)
                .entityTypeLabel(type != null ? type.getDisplayName() : null)
                .entityId(entity.getEntityId())
                .title(entity.getTitle())
                .subtitle(entity.getSubtitle())
                .branch(entity.getBranch())
                .contactNumber(entity.getContactNumber())
                .address(entity.getAddress())
                .snapshot(entity.getSnapshot())
                .deletedBy(entity.getDeletedBy())
                .deletedAt(entity.getDeletedAt())
                .restorable(type == RecycleBinEntityType.KHATABOOK
                        || type == RecycleBinEntityType.ORGANIZATION
                        || type == RecycleBinEntityType.USER)
                .build();
    }
}
