package com.puff.tech.financemanagement.usecase;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.financemanagement.repository.CashbookEntry;
import com.puff.tech.financemanagement.repository.FinanceEntryBase;
import com.puff.tech.financemanagement.service.CashbookLinkService;
import com.puff.tech.financemanagement.service.FinanceEntryStore;
import com.puff.tech.financemanagement.service.FinanceEntryStores;
import com.puff.tech.financemanagement.usecase.payload.DeleteFinanceEntryUCRequest;
import com.puff.tech.financemanagement.usecase.payload.DeleteFinanceEntryUCResponse;
import com.puff.tech.security.UseCaseContext;
import io.micronaut.transaction.annotation.Transactional;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

@Singleton
public class DeleteFinanceEntryUC implements MonoUC<DeleteFinanceEntryUCRequest, DeleteFinanceEntryUCResponse> {

    private final FinanceEntryStores stores;
    private final CashbookLinkService cashbookLink;

    public DeleteFinanceEntryUC(FinanceEntryStores stores, CashbookLinkService cashbookLink) {
        this.stores = stores;
        this.cashbookLink = cashbookLink;
    }

    @Override
    @Transactional
    public Mono<DeleteFinanceEntryUCResponse> execute(DeleteFinanceEntryUCRequest request, UseCaseContext context) {
        Long memberId = context.securityContext() == null ? null : context.securityContext().memberId();
        if (memberId == null) {
            return Mono.error(new IllegalStateException("No organization selected"));
        }
        if (request.id() == null) {
            return Mono.error(new IllegalArgumentException("Entry id is required"));
        }
        return delete(stores.of(request.type()), request.id(), memberId);
    }

    private <E extends FinanceEntryBase> Mono<DeleteFinanceEntryUCResponse> delete(
            FinanceEntryStore<E> store, Long id, Long memberId) {
        String label = store.type().getLabel();
        return store.findByIdAndMember().apply(id, memberId)
                .switchIfEmpty(Mono.error(new IllegalArgumentException(label + " not found")))
                .flatMap(entry -> {
                    if (entry instanceof CashbookEntry cashbook && cashbook.isLinked()) {
                        return Mono.error(new IllegalArgumentException(SaveFinanceEntryUC.linkedMessage(cashbook, "delete")));
                    }
                    return store.delete().apply(entry);
                })
                .flatMap(count -> cashbookLink.unlink(store.type(), id))
                .map(count -> new DeleteFinanceEntryUCResponse(id, label + " deleted"));
    }
}
