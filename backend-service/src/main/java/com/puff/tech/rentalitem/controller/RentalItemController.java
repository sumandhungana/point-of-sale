package com.puff.tech.rentalitem.controller;

import com.puff.tech.core.responses.RestResponse;
import com.puff.tech.rentalitem.usecase.add.AddRentalUC;
import com.puff.tech.rentalitem.usecase.add.AddRentalUCRequest;
import com.puff.tech.rentalitem.usecase.add.AddRentalUCResponse;
import com.puff.tech.rentalitem.usecase.delete.DeleteRentalUC;
import com.puff.tech.rentalitem.usecase.delete.DeleteRentalUCRequest;
import com.puff.tech.rentalitem.usecase.delete.DeleteRentalUCResponse;
import com.puff.tech.rentalitem.usecase.getall.GetAllRentalUC;
import com.puff.tech.rentalitem.usecase.getall.GetAllRentalUCRequest;
import com.puff.tech.rentalitem.usecase.getall.GetAllRentalUCResponse;
import com.puff.tech.rentalitem.usecase.update.UpdateRentalUC;
import com.puff.tech.rentalitem.usecase.update.UpdateRentalUCRequest;
import com.puff.tech.rentalitem.usecase.update.UpdateRentalUCResponse;
import com.puff.tech.security.Secured;
import com.puff.tech.usermanagement.enums.Permission;
import io.micronaut.http.annotation.Body;
import io.micronaut.http.annotation.Controller;
import io.micronaut.http.annotation.Delete;
import io.micronaut.http.annotation.Get;
import io.micronaut.http.annotation.PathVariable;
import io.micronaut.http.annotation.Post;
import io.micronaut.http.annotation.Put;
import reactor.core.publisher.Mono;

import java.util.List;

@Controller("rental")
public class RentalItemController {

    private final AddRentalUC addRentalUC;
    private final GetAllRentalUC getAllRentalUC;
    private final UpdateRentalUC updateRentalUC;
    private final DeleteRentalUC deleteRentalUC;

    public RentalItemController(AddRentalUC addRentalUC,
                                GetAllRentalUC getAllRentalUC,
                                UpdateRentalUC updateRentalUC,
                                DeleteRentalUC deleteRentalUC) {
        this.addRentalUC = addRentalUC;
        this.getAllRentalUC = getAllRentalUC;
        this.updateRentalUC = updateRentalUC;
        this.deleteRentalUC = deleteRentalUC;
    }

    @Secured(permissions = {Permission.RENTAL_ADD, Permission.RENTAL_CREATE})
    @Post
    public Mono<RestResponse<AddRentalUCResponse>> addRental(@Body AddRentalUCRequest payload) {
        return addRentalUC.execute(payload)
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Error on Controller:: " + err.getLocalizedMessage())));
    }

    @Secured(permissions = {Permission.RENTAL_GET_ALL, Permission.RENTAL_LIST})
    @Get("list")
    public Mono<RestResponse<List<GetAllRentalUCResponse>>> getAllRentalItems() {
        return getAllRentalUC.execute(new GetAllRentalUCRequest())
                .collectList()
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Unexpected happened:: " + err.getLocalizedMessage())));
    }

    @Secured(permissions = {Permission.RENTAL_UPDATE, Permission.RENTAL_ADD, Permission.RENTAL_CREATE})
    @Put("{id}")
    public Mono<RestResponse<UpdateRentalUCResponse>> updateRental(@PathVariable Long id,
                                                                   @Body UpdateRentalUCRequest payload) {
        var effectivePayload = payload.id() != null
                ? payload
                : new UpdateRentalUCRequest(
                        id,
                        payload.rentalItemName(),
                        payload.phoneNumber(),
                        payload.address(),
                        payload.rentalAmount(),
                        payload.rentalPeriod(),
                        payload.startDate(),
                        payload.endDate(),
                        payload.remarks()
                );
        return updateRentalUC.execute(effectivePayload)
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Error updating rental:: " + err.getLocalizedMessage())));
    }

    @Secured(permissions = {Permission.RENTAL_DELETE})
    @Delete("{id}")
    public Mono<RestResponse<DeleteRentalUCResponse>> deleteRental(@PathVariable Long id) {
        return deleteRentalUC.execute(new DeleteRentalUCRequest(id))
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Error deleting rental:: " + err.getLocalizedMessage())));
    }
}
