package com.puff.tech.staffmanagement.usecase.staff.update;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.staffmanagement.converter.StaffConvertor;
import com.puff.tech.staffmanagement.repository.OrganizationStaffRepository;
import jakarta.inject.Inject;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

@Singleton
public class UpdateStaffUseCase implements MonoUC<UpdateStaffUseCaseRequest, UpdateStaffUseCaseResponse> {

    private final OrganizationStaffRepository staffRepository;

    @Inject
    public UpdateStaffUseCase(OrganizationStaffRepository staffRepository) {
        this.staffRepository = staffRepository;
    }

    @Override
    public Mono<UpdateStaffUseCaseResponse> execute(UpdateStaffUseCaseRequest request, UseCaseContext context) {
        if (request.id() == null) {
            return Mono.error(new IllegalArgumentException("Staff id is required"));
        }
        Long memberId = context.securityContext().memberId();
        return staffRepository.findByIdAndMemberId(Long.valueOf(request.id()), memberId)
                .switchIfEmpty(Mono.error(new IllegalArgumentException("Staff not found")))
                .flatMap(existing -> {
                    var updatedEntity = StaffConvertor.toEntityUpdate(request, existing);
                    return staffRepository.update(updatedEntity)
                            .map(saved -> new UpdateStaffUseCaseResponse("Staff updated successfully"));
                });
    }
}
