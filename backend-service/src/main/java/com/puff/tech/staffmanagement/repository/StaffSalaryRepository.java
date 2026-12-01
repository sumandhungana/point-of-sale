package com.puff.tech.staffmanagement.repository;

import io.micronaut.data.model.query.builder.sql.Dialect;
import io.micronaut.data.r2dbc.annotation.R2dbcRepository;
import io.micronaut.data.repository.reactive.ReactorCrudRepository;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

@R2dbcRepository(
        dialect = Dialect.POSTGRES
)
public interface StaffSalaryRepository extends ReactorCrudRepository<StaffSalaryEntity, Integer> {

    Flux<StaffSalaryEntity> findByStaffIdAndMemberId(Long staffId, Long memberId);

    Mono<StaffSalaryEntity> findByIdAndMemberId(Long id, Long memberId);

    Mono<Void> deleteByStaffIdAndMemberId(Long staffId, Long memberId);
}
