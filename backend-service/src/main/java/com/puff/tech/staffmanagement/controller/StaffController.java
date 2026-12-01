package com.puff.tech.staffmanagement.controller;

import com.puff.tech.core.responses.RestResponse;
import com.puff.tech.security.Secured;
import com.puff.tech.staffmanagement.usecase.staff.create.CreateStaffUseCase;
import com.puff.tech.staffmanagement.usecase.staff.create.CreateStaffUseCaseRequest;
import com.puff.tech.staffmanagement.usecase.staff.create.CreateStaffUseCaseResponse;
import com.puff.tech.staffmanagement.usecase.staff.delete.DeleteStaffUseCase;
import com.puff.tech.staffmanagement.usecase.staff.delete.DeleteStaffUseCaseRequest;
import com.puff.tech.staffmanagement.usecase.staff.delete.DeleteStaffUseCaseResponse;
import com.puff.tech.staffmanagement.usecase.staff.get.GetStaffUCRequest;
import com.puff.tech.staffmanagement.usecase.staff.get.GetStaffUseCase;
import com.puff.tech.staffmanagement.usecase.staff.get.GetStaffUseCaseResponse;
import com.puff.tech.staffmanagement.usecase.staff.getattendance.GetAttendanceUseCase;
import com.puff.tech.staffmanagement.usecase.staff.getattendance.GetAttendanceUseCaseRequest;
import com.puff.tech.staffmanagement.usecase.staff.getone.GetOneStaffUseCase;
import com.puff.tech.staffmanagement.usecase.staff.getone.GetOneStaffUseCaseRequest;
import com.puff.tech.staffmanagement.usecase.staff.update.UpdateStaffUseCase;
import com.puff.tech.staffmanagement.usecase.staff.update.UpdateStaffUseCaseRequest;
import com.puff.tech.staffmanagement.usecase.staff.update.UpdateStaffUseCaseResponse;
import com.puff.tech.staffmanagement.usecase.staffattendance.get.GetStaffAttendanceUCResponse;
import com.puff.tech.usermanagement.enums.Permission;
import io.micronaut.http.annotation.*;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.util.List;

@Controller("staff")
public class StaffController {

    private final CreateStaffUseCase createStaffUseCase;
    private final GetStaffUseCase getStaffUseCase;
    private final GetOneStaffUseCase getOneStaffUseCase;
    private final GetAttendanceUseCase getAttendanceUseCase;
    private final UpdateStaffUseCase updateStaffUseCase;
    private final DeleteStaffUseCase deleteStaffUseCase;

    public StaffController(CreateStaffUseCase createStaffUseCase,
                           GetStaffUseCase getStaffUseCase,
                           GetOneStaffUseCase getOneStaffUseCase,
                           GetAttendanceUseCase getAttendanceUseCase,
                           UpdateStaffUseCase updateStaffUseCase,
                           DeleteStaffUseCase deleteStaffUseCase ) {
        this.createStaffUseCase = createStaffUseCase;
        this.getStaffUseCase = getStaffUseCase;
        this.getOneStaffUseCase = getOneStaffUseCase;
        this.getAttendanceUseCase = getAttendanceUseCase;
        this.updateStaffUseCase = updateStaffUseCase;
        this.deleteStaffUseCase = deleteStaffUseCase;
    }

    @Secured
    @Post()
    public Mono<RestResponse<CreateStaffUseCaseResponse>> create(@Body CreateStaffUseCaseRequest request){
        return createStaffUseCase.execute(request)
                .map(RestResponse::success)
                .onErrorResume(err-> Mono.just(RestResponse.error("Unexpected on controller " +err.getLocalizedMessage())));
    }

    @Secured(permissions = {Permission.STAFF_FIND_ALL})
    @Get("/all-staffs")
    public Mono<RestResponse<List<GetStaffUseCaseResponse>>> get(){
        return getStaffUseCase.execute(new GetStaffUCRequest())
                .collectList()
                .map(RestResponse::success)
                .onErrorResume(err ->
                        Mono.just(
                                RestResponse.error(
                                        "Unexpected on controller " + err.getLocalizedMessage()
                                )
                        )
                );
    }

    @Get("/{id}/attendance")
    public Flux<RestResponse<GetStaffAttendanceUCResponse>> getAttendance(@PathVariable Integer id){
        var request= new GetAttendanceUseCaseRequest(id);
        return getAttendanceUseCase.execute(request)
                .map(RestResponse::success)
                .onErrorResume(err-> Flux.just(RestResponse.error("Unexpected on controller" +err.getLocalizedMessage())));
    }

    @Secured(permissions = {Permission.STAFF_FIND_ONE})
    @Get("{id}")
    public Mono<RestResponse<GetStaffUseCaseResponse>> getOne(@PathVariable Integer id){
        var request= new GetOneStaffUseCaseRequest(id);
        return getOneStaffUseCase.execute(request)
                .map(RestResponse::success)
                .onErrorResume(err-> Mono.just(RestResponse.error("Unexpected on controller" +err.getLocalizedMessage())));
    }

    @Secured(permissions = {Permission.STAFF_UPDATE})
    @Put("{id}")
    public Mono<RestResponse<UpdateStaffUseCaseResponse>> update(@PathVariable Integer id, @Body UpdateStaffUseCaseRequest request){
        var effectiveRequest = request.id() != null
                ? request
                : new UpdateStaffUseCaseRequest(
                        id,
                        request.name(),
                        request.phone(),
                        request.address(),
                        request.email(),
                        request.remarks(),
                        request.profileImageUrl()
                );
        return updateStaffUseCase.execute(effectiveRequest)
                .map(RestResponse::success)
                .onErrorResume(err-> Mono.just(RestResponse.error("Unexpected on controller " +err.getLocalizedMessage())));
    }

    @Secured(permissions = {Permission.STAFF_DELETE})
    @Delete("{id}")
    public Mono<RestResponse<DeleteStaffUseCaseResponse>> delete(@PathVariable Integer id){
        var request= new DeleteStaffUseCaseRequest(id);
        return deleteStaffUseCase.execute(request)
                .map(RestResponse::success)
                .onErrorResume(err-> Mono.just(RestResponse.error("Unexpected on controller" +err.getLocalizedMessage())));
    }
}

