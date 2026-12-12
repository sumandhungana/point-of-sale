package com.puff.tech.recyclebin.repository;

import com.puff.tech.recyclebin.enums.RecycleBinEntityType;
import io.micronaut.data.model.query.builder.sql.Dialect;
import io.micronaut.data.r2dbc.annotation.R2dbcRepository;
import io.micronaut.data.repository.reactive.ReactorCrudRepository;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

@R2dbcRepository(dialect = Dialect.POSTGRES)
public interface RecycleBinRepository extends ReactorCrudRepository<RecycleBinEntity, Long> {

    Flux<RecycleBinEntity> findByMemberIdAndRestoredFalseOrderByDeletedAtDesc(Long memberId);

    Flux<RecycleBinEntity> findByMemberIdAndEntityTypeAndRestoredFalseOrderByDeletedAtDesc(
            Long memberId,
            RecycleBinEntityType entityType
    );

    Mono<RecycleBinEntity> findByIdAndMemberIdAndRestoredFalse(Long id, Long memberId);

    Mono<Boolean> existsByEntityTypeAndEntityIdAndRestoredFalse(
            RecycleBinEntityType entityType,
            Long entityId
    );

    Flux<RecycleBinEntity> findByEntityTypeAndRestoredFalse(RecycleBinEntityType entityType);
}
