package com.puff.tech.financemanagement.repository;

import io.micronaut.data.annotation.Query;
import io.micronaut.data.model.query.builder.sql.Dialect;
import io.micronaut.data.r2dbc.annotation.R2dbcRepository;
import io.micronaut.data.repository.reactive.ReactorCrudRepository;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

@R2dbcRepository(dialect = Dialect.POSTGRES)
public interface ExpenseEntryRepository extends ReactorCrudRepository<ExpenseEntry, Long> {

    @Query("SELECT * FROM expense_entries WHERE member_id = :memberId ORDER BY entry_date DESC, id DESC")
    Flux<ExpenseEntry> findAllForMember(Long memberId);

    Mono<ExpenseEntry> findByIdAndMemberId(Long id, Long memberId);

    @Query("SELECT COALESCE(MAX(seq_no), 0) FROM expense_entries WHERE member_id = :memberId")
    Mono<Integer> findMaxSeqNo(Long memberId);
}
