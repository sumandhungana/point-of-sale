package com.puff.tech.setting.repository;

import io.micronaut.data.annotation.Query;
import io.micronaut.data.model.query.builder.sql.Dialect;
import io.micronaut.data.r2dbc.annotation.R2dbcRepository;
import io.micronaut.data.repository.reactive.ReactorCrudRepository;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

@R2dbcRepository(dialect = Dialect.POSTGRES)
public interface IntegrationConfigRepository extends ReactorCrudRepository<IntegrationConfigEntity, Long> {

    @Query("SELECT * FROM integration_configs WHERE member_id = :memberId ORDER BY is_default DESC, updated_at DESC, id DESC")
    Flux<IntegrationConfigEntity> findAllByMember(Long memberId);

    @Query("SELECT * FROM integration_configs WHERE member_id = :memberId AND UPPER(category) = UPPER(:category) ORDER BY is_default DESC, updated_at DESC, id DESC")
    Flux<IntegrationConfigEntity> findAllByMemberAndCategory(Long memberId, String category);

    Mono<IntegrationConfigEntity> findByIdAndMemberId(Long id, Long memberId);

    @Query("UPDATE integration_configs SET is_default = false WHERE member_id = :memberId AND UPPER(category) = UPPER(:category) AND id <> :excludeId")
    Mono<Long> clearDefaultForCategoryExcept(Long memberId, String category, Long excludeId);

    @Query("UPDATE integration_configs SET is_default = false WHERE member_id = :memberId AND UPPER(category) = UPPER(:category)")
    Mono<Long> clearDefaultForCategory(Long memberId, String category);
}
