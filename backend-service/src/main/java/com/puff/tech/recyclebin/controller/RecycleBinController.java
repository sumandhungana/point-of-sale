package com.puff.tech.recyclebin.controller;

import com.puff.tech.core.responses.RestResponse;
import com.puff.tech.recyclebin.usecase.get.GetRecycleBinItemsUC;
import com.puff.tech.recyclebin.usecase.get.GetRecycleBinItemsUCRequest;
import com.puff.tech.recyclebin.usecase.get.GetRecycleBinItemsUCResponse;
import com.puff.tech.recyclebin.usecase.restore.RestoreRecycleBinItemUC;
import com.puff.tech.recyclebin.usecase.restore.RestoreRecycleBinItemUCRequest;
import com.puff.tech.recyclebin.usecase.restore.RestoreRecycleBinItemUCResponse;
import com.puff.tech.security.Secured;
import com.puff.tech.usermanagement.enums.Permission;
import io.micronaut.core.annotation.Nullable;
import io.micronaut.http.annotation.Controller;
import io.micronaut.http.annotation.Get;
import io.micronaut.http.annotation.PathVariable;
import io.micronaut.http.annotation.Post;
import io.micronaut.http.annotation.QueryValue;
import reactor.core.publisher.Mono;

import java.util.List;

@Controller("recycle-bin")
public class RecycleBinController {

    private final GetRecycleBinItemsUC getRecycleBinItemsUC;
    private final RestoreRecycleBinItemUC restoreRecycleBinItemUC;

    public RecycleBinController(GetRecycleBinItemsUC getRecycleBinItemsUC,
                                RestoreRecycleBinItemUC restoreRecycleBinItemUC) {
        this.getRecycleBinItemsUC = getRecycleBinItemsUC;
        this.restoreRecycleBinItemUC = restoreRecycleBinItemUC;
    }

    @Secured(permissions = {
            Permission.RECYCLE_BIN_VIEW,
            Permission.OWN_KHATA_BOOK_VIEW,
            Permission.OWN_KHATA_BOOK_ALL_MEMBER,
            Permission.OWN_KHATA_BOOK_DELETE,
            Permission.ORGANIZATION_List,
            Permission.ORGANIZATION_DELETE,
            Permission.USER_FIND_ALL,
            Permission.USER_DELETE
    })
    @Get
    public Mono<RestResponse<List<GetRecycleBinItemsUCResponse>>> list(
            @QueryValue @Nullable String entityType
    ) {
        return getRecycleBinItemsUC.execute(new GetRecycleBinItemsUCRequest(entityType))
                .collectList()
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error(
                        err.getMessage() != null ? err.getMessage() : "Failed to load Recycle Bin items"
                )));
    }

    @Secured(permissions = {
            Permission.RECYCLE_BIN_RESTORE,
            Permission.OWN_KHATA_BOOK_DELETE,
            Permission.OWN_KHATA_BOOK_UPDATE,
            Permission.ORGANIZATION_DELETE,
            Permission.ORGANIZATION_ACTIVE,
            Permission.ORGANIZATION_REGISTRATION,
            Permission.USER_DELETE,
            Permission.USER_UPDATE
    })
    @Post("/{id}/restore")
    public Mono<RestResponse<RestoreRecycleBinItemUCResponse>> restore(@PathVariable Long id) {
        return restoreRecycleBinItemUC.execute(new RestoreRecycleBinItemUCRequest(id))
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error(
                        err.getMessage() != null ? err.getMessage() : "Failed to restore item"
                )));
    }
}
