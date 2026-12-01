package com.puff.tech.staffmanagement.usecase.staffsalary.update;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.staffmanagement.converter.StaffSalaryConvertor;
import com.puff.tech.staffmanagement.repository.StaffSalaryRepository;
import jakarta.inject.Inject;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

@Singleton
public class UpdateStaffSalaryUseCase implements MonoUC<UpdateStaffSalaryUseCaseRequest, UpdateStaffSalaryUseCaseResponse> {

    private final StaffSalaryRepository staffSalaryRepository;

    @Inject
    public UpdateStaffSalaryUseCase(StaffSalaryRepository staffSalaryRepository) {
        this.staffSalaryRepository = staffSalaryRepository;
    }

    @Override
    public Mono<UpdateStaffSalaryUseCaseResponse> execute(UpdateStaffSalaryUseCaseRequest request, UseCaseContext context) {
        if (request.id() == null) {
            return Mono.error(new IllegalArgumentException("Salary id is required"));
        }
        Long memberId = context.securityContext().memberId();
        return staffSalaryRepository.findByIdAndMemberId(Long.valueOf(request.id()), memberId)
                .switchIfEmpty(Mono.error(new IllegalArgumentException("Staff salary record not found")))
                .flatMap(existing -> {
                    var updated = StaffSalaryConvertor.toEntityUpdate(request, existing);
                    return staffSalaryRepository.update(updated)
                            .map(saved -> new UpdateStaffSalaryUseCaseResponse("Staff salary updated successfully"));
                });
    }
}
