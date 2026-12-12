package com.puff.tech.financemanagement.usecase;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.financemanagement.enums.CashDirection;
import com.puff.tech.financemanagement.enums.FinanceEntryType;
import com.puff.tech.financemanagement.repository.CashbookEntry;
import com.puff.tech.financemanagement.repository.FinanceEntryBase;
import com.puff.tech.financemanagement.service.CashbookLinkService;
import com.puff.tech.financemanagement.service.FinanceEntryStore;
import com.puff.tech.financemanagement.service.FinanceEntryStores;
import com.puff.tech.financemanagement.usecase.payload.FinanceEntryBody;
import com.puff.tech.financemanagement.usecase.payload.FinanceEntryResponse;
import com.puff.tech.financemanagement.usecase.payload.SaveFinanceEntryUCRequest;
import com.puff.tech.security.UseCaseContext;
import io.micronaut.transaction.annotation.Transactional;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.Set;

/**
 * Creates (id == null) or updates an income / expense / cashbook entry of the caller's organization.
 * Income and expense entries are mirrored into the cashbook in the same transaction.
 */
@Singleton
public class SaveFinanceEntryUC implements MonoUC<SaveFinanceEntryUCRequest, FinanceEntryResponse> {

    private static final Set<String> PAYMENT_MODES = Set.of("CASH", "BANK", "CARD", "ONLINE", "CHEQUE", "OTHER");
    private static final BigDecimal MAX_AMOUNT = new BigDecimal("99999999999999999.99");

    private final FinanceEntryStores stores;
    private final CashbookLinkService cashbookLink;

    public SaveFinanceEntryUC(FinanceEntryStores stores, CashbookLinkService cashbookLink) {
        this.stores = stores;
        this.cashbookLink = cashbookLink;
    }

    @Override
    @Transactional
    public Mono<FinanceEntryResponse> execute(SaveFinanceEntryUCRequest request, UseCaseContext context) {
        var security = context.securityContext();
        if (security == null || security.memberId() == null) {
            return Mono.error(new IllegalStateException("No organization selected"));
        }
        FinanceEntryBody body = request.body();
        if (body == null) {
            return Mono.error(new IllegalArgumentException("Request body is required"));
        }
        BigDecimal amount = body.amount();
        if (amount == null || amount.signum() <= 0) {
            return Mono.error(new IllegalArgumentException("Amount must be greater than zero"));
        }
        if (amount.compareTo(MAX_AMOUNT) > 0) {
            return Mono.error(new IllegalArgumentException("Amount is too large"));
        }
        String paymentMode = body.paymentMode() == null || body.paymentMode().isBlank()
                ? "CASH" : body.paymentMode().trim().toUpperCase();
        if (!PAYMENT_MODES.contains(paymentMode)) {
            return Mono.error(new IllegalArgumentException("Unknown payment mode: " + body.paymentMode()));
        }
        String direction;
        if (request.type() == FinanceEntryType.CASHBOOK) {
            var parsed = CashDirection.parse(body.direction());
            if (parsed.isEmpty()) {
                return Mono.error(new IllegalArgumentException("Choose Cash In or Cash Out"));
            }
            direction = parsed.get().name();
        } else {
            direction = request.type() == FinanceEntryType.INCOME ? CashDirection.IN.name() : CashDirection.OUT.name();
        }
        LocalDate date = body.entryDate() != null ? body.entryDate() : LocalDate.now();

        return save(stores.of(request.type()), request.id(), body,
                amount.setScale(2, RoundingMode.HALF_UP), paymentMode, direction, date,
                security.memberId(), security.subject());
    }

    private <E extends FinanceEntryBase> Mono<FinanceEntryResponse> save(
            FinanceEntryStore<E> store, Long id, FinanceEntryBody body, BigDecimal amount,
            String paymentMode, String direction, LocalDate date, Long memberId, String actor) {

        String label = store.type().getLabel();
        String typeName = store.type().name();

        if (id == null) {
            return store.findMaxSeqNo().apply(memberId)
                    .defaultIfEmpty(0)
                    .flatMap(maxSeq -> {
                        E entry = store.factory().get();
                        int seq = maxSeq + 1;
                        entry.setMemberId(memberId);
                        entry.setSeqNo(seq);
                        entry.setEntryNo(store.type().formatNumber(seq));
                        entry.setCreatedBy(actor);
                        apply(entry, body, amount, paymentMode, direction, date, actor);
                        return store.save().apply(entry);
                    })
                    .flatMap(saved -> cashbookLink.sync(store.type(), saved).thenReturn(saved))
                    .map(saved -> FinanceEntryResponse.from(typeName, saved));
        }

        return store.findByIdAndMember().apply(id, memberId)
                .switchIfEmpty(Mono.error(new IllegalArgumentException(label + " not found")))
                .flatMap(entry -> {
                    if (entry instanceof CashbookEntry cashbook && cashbook.isLinked()) {
                        return Mono.error(new IllegalArgumentException(linkedMessage(cashbook, "edit")));
                    }
                    apply(entry, body, amount, paymentMode, direction, date, actor);
                    return store.update().apply(entry);
                })
                .flatMap(saved -> cashbookLink.sync(store.type(), saved).thenReturn(saved))
                .map(saved -> FinanceEntryResponse.from(typeName, saved));
    }

    private static void apply(FinanceEntryBase entry, FinanceEntryBody body, BigDecimal amount,
                              String paymentMode, String direction, LocalDate date, String actor) {
        entry.setEntryDate(date);
        entry.setCategoryId(body.categoryId());
        entry.setCategoryName(trimToNull(body.categoryName()));
        entry.setPartyName(trimToNull(body.partyName()));
        entry.setPaymentMode(paymentMode);
        entry.setAmount(amount);
        entry.setDirection(direction);
        entry.setRemarks(trimToNull(body.remarks()));
        entry.setUpdatedBy(actor);
    }

    static String linkedMessage(CashbookEntry entry, String action) {
        String source = "EXPENSE".equals(entry.getSourceType()) ? "Expenses" : "Income";
        String no = entry.getSourceEntryNo() != null ? " " + entry.getSourceEntryNo() : "";
        return "This cashbook entry comes from " + source + no + ". " + Character.toUpperCase(action.charAt(0))
                + action.substring(1) + " it from the " + source + " page.";
    }

    private static String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
