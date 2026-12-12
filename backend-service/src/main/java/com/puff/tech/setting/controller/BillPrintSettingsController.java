package com.puff.tech.setting.controller;

import com.puff.tech.core.responses.RestResponse;
import com.puff.tech.security.Secured;
import com.puff.tech.setting.usecase.billprint.*;
import com.puff.tech.usermanagement.enums.Permission;
import io.micronaut.http.annotation.*;
import reactor.core.publisher.Mono;

@Controller("/bill-print-settings")
public class BillPrintSettingsController {

    private final GetBillPrintSettingsUC getUC;
    private final UpdateBillPrintSettingsUC updateUC;
    private final ResetBillPrintSettingsUC resetUC;

    public BillPrintSettingsController(
            GetBillPrintSettingsUC getUC,
            UpdateBillPrintSettingsUC updateUC,
            ResetBillPrintSettingsUC resetUC
    ) {
        this.getUC = getUC;
        this.updateUC = updateUC;
        this.resetUC = resetUC;
    }

    @Secured(permissions = {Permission.BILLS_PRINT_VIEW, Permission.BILLS_PRINT_UPDATE})
    @Get
    public Mono<RestResponse<BillPrintSettingsDto>> get() {
        return getUC.execute(new GetBillPrintSettingsUC.Request())
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Failed to fetch bills & print settings: " + err.getMessage())));
    }

    @Secured(permissions = {Permission.BILLS_PRINT_UPDATE})
    @Put
    public Mono<RestResponse<BillPrintSettingsDto>> update(@Body UpdateBillPrintSettingsRequest request) {
        return updateUC.execute(request)
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Failed to save bills & print settings: " + err.getMessage())));
    }

    @Secured(permissions = {Permission.BILLS_PRINT_RESET, Permission.BILLS_PRINT_UPDATE})
    @Post("/reset")
    public Mono<RestResponse<BillPrintSettingsDto>> reset() {
        return resetUC.execute(new ResetBillPrintSettingsUC.Request())
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Failed to reset bills & print settings: " + err.getMessage())));
    }
}
