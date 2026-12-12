package com.puff.tech.financemanagement.service;

import com.puff.tech.financemanagement.enums.FinanceEntryType;
import com.puff.tech.financemanagement.repository.FinanceEntryBase;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.util.function.BiFunction;
import java.util.function.Function;
import java.util.function.Supplier;

/**
 * Type-safe bundle of repository operations for one finance book, so the use cases can
 * work on income, expense and cashbook entries with the same code.
 */
public record FinanceEntryStore<E extends FinanceEntryBase>(
        FinanceEntryType type,
        Supplier<E> factory,
        Function<Long, Flux<E>> findAllForMember,
        BiFunction<Long, Long, Mono<E>> findByIdAndMember,
        Function<Long, Mono<Integer>> findMaxSeqNo,
        Function<E, Mono<E>> save,
        Function<E, Mono<E>> update,
        Function<E, Mono<Long>> delete
) {
}
