package com.puff.tech.staffmanagement.usecase.staff.delete;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.staffmanagement.repository.OrganizationStaffRepository;
import com.puff.tech.staffmanagement.repository.StaffSalaryRepository;
import jakarta.inject.Inject;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

@Singleton
public class DeleteStaffUseCase implements MonoUC<DeleteStaffUseCaseRequest, DeleteStaffUseCaseResponse> {

    private final OrganizationStaffRepository staffRepository;
    private final StaffSalaryRepository staffSalaryRepository;

    @Inject
    public DeleteStaffUseCase(OrganizationStaffRepository staffRepository,
                              StaffSalaryRepository staffSalaryRepository) {
        this.staffRepository = staffRepository;
        this.staffSalaryRepository = staffSalaryRepository;
    }

    @Override
    public Mono<DeleteStaffUseCaseResponse> execute(DeleteStaffUseCaseRequest request, UseCaseContext context) {
        if (request.id() == null) {
            return Mono.error(new IllegalArgumentException("Staff id is required"));
        }
        Long staffId = Long.valueOf(request.id());
        Long memberId = context.securityContext().memberId();

        return staffRepository.findByIdAndMemberId(staffId, memberId)
                .switchIfEmpty(Mono.error(new IllegalArgumentException("Staff not found")))
                .flatMap(existing ->
                        staffSalaryRepository.deleteByStaffIdAndMemberId(staffId, memberId)
                                .then(staffRepository.deleteById(staffId))
                                .thenReturn(new DeleteStaffUseCaseResponse("Staff deleted successfully"))
                );
    }
}
