package com.puff.tech.financemanagement.usecase;

import com.puff.tech.core.usecases.FluxUC;
import com.puff.tech.financemanagement.service.FinanceEntryStore;
import com.puff.tech.financemanagement.service.FinanceEntryStores;
import com.puff.tech.financemanagement.usecase.payload.FinanceEntryResponse;
import com.puff.tech.financemanagement.usecase.payload.ListFinanceEntriesUCRequest;
import com.puff.tech.financemanagement.repository.FinanceEntryBase;
import com.puff.tech.security.UseCaseContext;
import jakarta.inject.Singleton;
import reactor.core.publisher.Flux;

@Singleton
public class ListFinanceEntriesUC implements FluxUC<ListFinanceEntriesUCRequest, FinanceEntryResponse> {

    private final FinanceEntryStores stores;

    public ListFinanceEntriesUC(FinanceEntryStores stores) {
        this.stores = stores;
    }

    @Override
    public Flux<FinanceEntryResponse> execute(ListFinanceEntriesUCRequest request, UseCaseContext context) {
        Long memberId = context.securityContext() == null ? null : context.securityContext().memberId();
        if (memberId == null) {
            return Flux.error(new IllegalStateException("No organization selected"));
        }
        return list(stores.of(request.type()), memberId);
    }

    private <E extends FinanceEntryBase> Flux<FinanceEntryResponse> list(FinanceEntryStore<E> store, Long memberId) {
        String type = store.type().name();
        return store.findAllForMember().apply(memberId)
                .map(entry -> FinanceEntryResponse.from(type, entry));
    }
}
