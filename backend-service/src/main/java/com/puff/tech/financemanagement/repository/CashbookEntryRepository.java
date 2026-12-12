package com.puff.tech.financemanagement.repository;

import io.micronaut.data.annotation.Query;
import io.micronaut.data.model.query.builder.sql.Dialect;
import io.micronaut.data.r2dbc.annotation.R2dbcRepository;
import io.micronaut.data.repository.reactive.ReactorCrudRepository;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

@R2dbcRepository(dialect = Dialect.POSTGRES)
public interface CashbookEntryRepository extends ReactorCrudRepository<CashbookEntry, Long> {

    @Query("SELECT * FROM cashbook_entries WHERE member_id = :memberId ORDER BY entry_date DESC, id DESC")
    Flux<CashbookEntry> findAllForMember(Long memberId);

    Mono<CashbookEntry> findByIdAndMemberId(Long id, Long memberId);

    @Query("SELECT COALESCE(MAX(seq_no), 0) FROM cashbook_entries WHERE member_id = :memberId")
    Mono<Integer> findMaxSeqNo(Long memberId);

    Mono<CashbookEntry> findBySourceTypeAndSourceId(String sourceType, Long sourceId);

    @Query("DELETE FROM cashbook_entries WHERE source_type = :sourceType AND source_id = :sourceId")
    Mono<Long> deleteLinked(String sourceType, Long sourceId);
}
