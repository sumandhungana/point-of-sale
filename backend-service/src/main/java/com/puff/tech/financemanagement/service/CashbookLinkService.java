package com.puff.tech.financemanagement.service;

import com.puff.tech.financemanagement.enums.FinanceEntryType;
import com.puff.tech.financemanagement.repository.CashbookEntry;
import com.puff.tech.financemanagement.repository.CashbookEntryRepository;
import com.puff.tech.financemanagement.repository.FinanceEntryBase;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

/**
 * Mirrors every income and expense entry into the cashbook.
 * <ul>
 *   <li>Income → Cash IN row, Expense → Cash OUT row, linked by (source_type, source_id).</li>
 *   <li>Saving the source creates or updates its cashbook row; deleting the source deletes it.</li>
 *   <li>Linked rows cannot be edited or deleted from the cashbook itself (see SaveFinanceEntryUC / DeleteFinanceEntryUC).</li>
 * </ul>
 */
@Singleton
public class CashbookLinkService {

    private final CashbookEntryRepository cashbookRepository;

    public CashbookLinkService(CashbookEntryRepository cashbookRepository) {
        this.cashbookRepository = cashbookRepository;
    }

    public static boolean isLinkable(FinanceEntryType type) {
        return type == FinanceEntryType.INCOME || type == FinanceEntryType.EXPENSE;
    }

    /** Create or refresh the cashbook row that mirrors {@code source}. No-op for cashbook entries. */
    public Mono<CashbookEntry> sync(FinanceEntryType type, FinanceEntryBase source) {
        if (!isLinkable(type) || source.getId() == null) {
            return Mono.empty();
        }
        return cashbookRepository.findBySourceTypeAndSourceId(type.name(), source.getId())
                .flatMap(existing -> {
                    copy(source, existing);
                    return cashbookRepository.update(existing);
                })
                .switchIfEmpty(Mono.defer(() -> create(type, source)));
    }

    /** Remove the cashbook row mirroring the given income / expense entry, if any. */
    public Mono<Long> unlink(FinanceEntryType type, Long sourceId) {
        if (!isLinkable(type) || sourceId == null) {
            return Mono.just(0L);
        }
        return cashbookRepository.deleteLinked(type.name(), sourceId).defaultIfEmpty(0L);
    }

    private Mono<CashbookEntry> create(FinanceEntryType type, FinanceEntryBase source) {
        return cashbookRepository.findMaxSeqNo(source.getMemberId())
                .defaultIfEmpty(0)
                .flatMap(maxSeq -> {
                    int seq = maxSeq + 1;
                    CashbookEntry row = new CashbookEntry();
                    row.setMemberId(source.getMemberId());
                    row.setSeqNo(seq);
                    row.setEntryNo(FinanceEntryType.CASHBOOK.formatNumber(seq));
                    row.setSourceType(type.name());
                    row.setSourceId(source.getId());
                    row.setCreatedBy(source.getCreatedBy());
                    copy(source, row);
                    return cashbookRepository.save(row);
                });
    }

    private static void copy(FinanceEntryBase source, CashbookEntry row) {
        row.setSourceEntryNo(source.getEntryNo());
        row.setEntryDate(source.getEntryDate());
        row.setCategoryId(source.getCategoryId());
        row.setCategoryName(source.getCategoryName());
        row.setPartyName(source.getPartyName());
        row.setPaymentMode(source.getPaymentMode());
        row.setAmount(source.getAmount());
        row.setDirection(source.getDirection());
        row.setRemarks(source.getRemarks());
        row.setUpdatedBy(source.getUpdatedBy());
    }
}
