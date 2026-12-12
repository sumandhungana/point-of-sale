package com.puff.tech.financemanagement.controller;

import com.puff.tech.core.responses.RestResponse;
import com.puff.tech.financemanagement.enums.FinanceEntryType;
import com.puff.tech.financemanagement.usecase.DeleteFinanceEntryUC;
import com.puff.tech.financemanagement.usecase.ListFinanceEntriesUC;
import com.puff.tech.financemanagement.usecase.SaveFinanceEntryUC;
import com.puff.tech.financemanagement.usecase.payload.DeleteFinanceEntryUCRequest;
import com.puff.tech.financemanagement.usecase.payload.DeleteFinanceEntryUCResponse;
import com.puff.tech.financemanagement.usecase.payload.FinanceEntryBody;
import com.puff.tech.financemanagement.usecase.payload.FinanceEntryResponse;
import com.puff.tech.financemanagement.usecase.payload.ListFinanceEntriesUCRequest;
import com.puff.tech.financemanagement.usecase.payload.SaveFinanceEntryUCRequest;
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

/**
 * Income, Expense and Cashbook books. Base path: /api/v1/finance/{income|expense|cashbook}.
 */
@Controller("finance")
public class FinanceController {

    private final ListFinanceEntriesUC listUC;
    private final SaveFinanceEntryUC saveUC;
    private final DeleteFinanceEntryUC deleteUC;

    public FinanceController(ListFinanceEntriesUC listUC, SaveFinanceEntryUC saveUC, DeleteFinanceEntryUC deleteUC) {
        this.listUC = listUC;
        this.saveUC = saveUC;
        this.deleteUC = deleteUC;
    }

    // ---------------------------------------------------------------- income
    @Secured(permissions = {Permission.INCOME_FIND_ALL})
    @Get("income")
    public Mono<RestResponse<List<FinanceEntryResponse>>> listIncome() {
        return list(FinanceEntryType.INCOME);
    }

    @Secured(permissions = {Permission.INCOME_CREATE})
    @Post("income")
    public Mono<RestResponse<FinanceEntryResponse>> addIncome(@Body FinanceEntryBody body) {
        return save(FinanceEntryType.INCOME, null, body);
    }

    @Secured(permissions = {Permission.INCOME_UPDATE})
    @Put("income/{id}")
    public Mono<RestResponse<FinanceEntryResponse>> updateIncome(@PathVariable Long id, @Body FinanceEntryBody body) {
        return save(FinanceEntryType.INCOME, id, body);
    }

    @Secured(permissions = {Permission.INCOME_DELETE})
    @Delete("income/{id}")
    public Mono<RestResponse<DeleteFinanceEntryUCResponse>> deleteIncome(@PathVariable Long id) {
        return delete(FinanceEntryType.INCOME, id);
    }

    // --------------------------------------------------------------- expense
    @Secured(permissions = {Permission.EXPENSE_FIND_ALL})
    @Get("expense")
    public Mono<RestResponse<List<FinanceEntryResponse>>> listExpense() {
        return list(FinanceEntryType.EXPENSE);
    }

    @Secured(permissions = {Permission.EXPENSE_CREATE})
    @Post("expense")
    public Mono<RestResponse<FinanceEntryResponse>> addExpense(@Body FinanceEntryBody body) {
        return save(FinanceEntryType.EXPENSE, null, body);
    }

    @Secured(permissions = {Permission.EXPENSE_UPDATE})
    @Put("expense/{id}")
    public Mono<RestResponse<FinanceEntryResponse>> updateExpense(@PathVariable Long id, @Body FinanceEntryBody body) {
        return save(FinanceEntryType.EXPENSE, id, body);
    }

    @Secured(permissions = {Permission.EXPENSE_DELETE})
    @Delete("expense/{id}")
    public Mono<RestResponse<DeleteFinanceEntryUCResponse>> deleteExpense(@PathVariable Long id) {
        return delete(FinanceEntryType.EXPENSE, id);
    }

    // -------------------------------------------------------------- cashbook
    @Secured(permissions = {Permission.CASHBOOK_FIND_ALL})
    @Get("cashbook")
    public Mono<RestResponse<List<FinanceEntryResponse>>> listCashbook() {
        return list(FinanceEntryType.CASHBOOK);
    }

    @Secured(permissions = {Permission.CASHBOOK_CREATE})
    @Post("cashbook")
    public Mono<RestResponse<FinanceEntryResponse>> addCashbook(@Body FinanceEntryBody body) {
        return save(FinanceEntryType.CASHBOOK, null, body);
    }

    @Secured(permissions = {Permission.CASHBOOK_UPDATE})
    @Put("cashbook/{id}")
    public Mono<RestResponse<FinanceEntryResponse>> updateCashbook(@PathVariable Long id, @Body FinanceEntryBody body) {
        return save(FinanceEntryType.CASHBOOK, id, body);
    }

    @Secured(permissions = {Permission.CASHBOOK_DELETE})
    @Delete("cashbook/{id}")
    public Mono<RestResponse<DeleteFinanceEntryUCResponse>> deleteCashbook(@PathVariable Long id) {
        return delete(FinanceEntryType.CASHBOOK, id);
    }

    // --------------------------------------------------------------- helpers
    private Mono<RestResponse<List<FinanceEntryResponse>>> list(FinanceEntryType type) {
        return listUC.execute(new ListFinanceEntriesUCRequest(type))
                .collectList()
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error(err.getLocalizedMessage())));
    }

    private Mono<RestResponse<FinanceEntryResponse>> save(FinanceEntryType type, Long id, FinanceEntryBody body) {
        return saveUC.execute(new SaveFinanceEntryUCRequest(type, id, body))
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error(err.getLocalizedMessage())));
    }

    private Mono<RestResponse<DeleteFinanceEntryUCResponse>> delete(FinanceEntryType type, Long id) {
        return deleteUC.execute(new DeleteFinanceEntryUCRequest(type, id))
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error(err.getLocalizedMessage())));
    }
}
