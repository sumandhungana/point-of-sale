package com.puff.tech.setting.repository;

import io.micronaut.data.annotation.Query;
import io.micronaut.data.model.query.builder.sql.Dialect;
import io.micronaut.data.r2dbc.annotation.R2dbcRepository;
import io.micronaut.data.repository.reactive.ReactorCrudRepository;
import reactor.core.publisher.Mono;

@R2dbcRepository(dialect = Dialect.POSTGRES)
public interface BillPrintSettingsRepository extends ReactorCrudRepository<BillPrintSettingsEntity, Long> {

    @Query("SELECT * FROM bill_print_settings WHERE member_id = :memberId ORDER BY id ASC LIMIT 1")
    Mono<BillPrintSettingsEntity> findByMember(Long memberId);
}
