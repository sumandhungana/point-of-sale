package com.puff.tech.financemanagement.repository;

import io.micronaut.data.annotation.Query;
import io.micronaut.data.model.query.builder.sql.Dialect;
import io.micronaut.data.r2dbc.annotation.R2dbcRepository;
import io.micronaut.data.repository.reactive.ReactorCrudRepository;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

@R2dbcRepository(dialect = Dialect.POSTGRES)
public interface IncomeEntryRepository extends ReactorCrudRepository<IncomeEntry, Long> {

    @Query("SELECT * FROM income_entries WHERE member_id = :memberId ORDER BY entry_date DESC, id DESC")
    Flux<IncomeEntry> findAllForMember(Long memberId);

    Mono<IncomeEntry> findByIdAndMemberId(Long id, Long memberId);

    @Query("SELECT COALESCE(MAX(seq_no), 0) FROM income_entries WHERE member_id = :memberId")
    Mono<Integer> findMaxSeqNo(Long memberId);
}
