package com.puff.tech.rentalitem.usecase.update;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.rentalitem.repository.RentalItemRepository;
import com.puff.tech.security.UseCaseContext;
import io.micronaut.transaction.annotation.Transactional;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

@Singleton
public class UpdateRentalUC implements MonoUC<UpdateRentalUCRequest, UpdateRentalUCResponse> {

    private final RentalItemRepository rentalItemRepository;

    public UpdateRentalUC(RentalItemRepository rentalItemRepository) {
        this.rentalItemRepository = rentalItemRepository;
    }

    @Override
    @Transactional
    public Mono<UpdateRentalUCResponse> execute(UpdateRentalUCRequest request, UseCaseContext context) {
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
                .flatMap(entity -> {
                    entity.setRentalItemName(request.rentalItemName());
                    entity.setPhoneNumber(request.phoneNumber());
                    entity.setAddress(request.address());
                    entity.setRentalAmount(request.rentalAmount());
                    entity.setRentalPeriod(request.rentalPeriod());
                    entity.setStartDate(request.startDate());
                    entity.setEndDate(request.endDate());
                    entity.setRemarks(request.remarks());
                    if (context != null && context.securityContext() != null) {
                        entity.setUpdatedBy(context.securityContext().subject());
                    }
                    return rentalItemRepository.update(entity)
                            .map(saved -> new UpdateRentalUCResponse(saved.getId(), saved.getRentalItemName()));
                });
    }
}

