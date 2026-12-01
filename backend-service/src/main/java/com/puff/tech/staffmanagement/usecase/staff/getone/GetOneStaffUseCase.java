package com.puff.tech.staffmanagement.usecase.staff.getone;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.staffmanagement.converter.StaffConvertor;
import com.puff.tech.staffmanagement.repository.OrganizationStaffRepository;
import com.puff.tech.staffmanagement.repository.StaffSalaryRepository;
import com.puff.tech.staffmanagement.usecase.staff.get.GetStaffUseCaseResponse;
import jakarta.inject.Inject;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

@Singleton
public class GetOneStaffUseCase implements MonoUC<GetOneStaffUseCaseRequest, GetStaffUseCaseResponse> {

    private final OrganizationStaffRepository staffRepository;
    private final StaffSalaryRepository staffSalaryRepository;


    @Inject
    public GetOneStaffUseCase(OrganizationStaffRepository staffRepository,
                              StaffSalaryRepository staffSalaryRepository) {
        this.staffRepository = staffRepository;
        this.staffSalaryRepository = staffSalaryRepository;
    }

    @Override
    public Mono<GetStaffUseCaseResponse> execute(GetOneStaffUseCaseRequest request, UseCaseContext context) {
        Long memberId = context.securityContext().memberId();
        return staffRepository.findByIdAndMemberId(Long.valueOf(request.id()), memberId)
                .flatMap(staff ->
                        staffSalaryRepository.findByStaffIdAndMemberId(staff.getId(), memberId)
                                .collectList()
                                .map(salaries -> {
                                    staff.setSalaries(salaries);
                                    return staff;
                                })
                )
                .map(StaffConvertor::toResponse)
                .onErrorResume(err -> Mono.error(new RuntimeException("Unexpected happened" + err.getLocalizedMessage())));
    }

}
