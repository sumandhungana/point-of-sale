package com.puff.tech.rentalitem.usecase.delete;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.rentalitem.repository.RentalItemRepository;
import com.puff.tech.security.UseCaseContext;
import io.micronaut.transaction.annotation.Transactional;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

@Singleton
public class DeleteRentalUC implements MonoUC<DeleteRentalUCRequest, DeleteRentalUCResponse> {

    private final RentalItemRepository rentalItemRepository;

    public DeleteRentalUC(RentalItemRepository rentalItemRepository) {
        this.rentalItemRepository = rentalItemRepository;
    }

    @Override
    @Transactional
    public Mono<DeleteRentalUCResponse> execute(DeleteRentalUCRequest request, UseCaseContext context) {
        if (request.id() == null) {
            return Mono.error(new IllegalArgumentException("Rental id is required"));
        }

        Long memberId = context != null && context.securityContext() != null
                ? context.securityContext().memberId()
                : null;

        var finder = memberId != null
                ? rentalItemRepository.findByIdAndMemberId(request.id(), memberId)
                : rentalItemRepository.findById(request.id());

        return finder
                .switchIfEmpty(Mono.error(new IllegalArgumentException("Rental item not found")))
                .flatMap(entity ->
                        rentalItemRepository.deleteById(entity.getId())
                                .thenReturn(new DeleteRentalUCResponse("Rental item deleted successfully"))
                );
    }
}

