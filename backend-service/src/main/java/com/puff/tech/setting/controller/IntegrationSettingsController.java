package com.puff.tech.setting.controller;

import com.puff.tech.core.responses.RestResponse;
import com.puff.tech.security.Secured;
import com.puff.tech.setting.usecase.integration.*;
import com.puff.tech.usermanagement.enums.Permission;
import io.micronaut.core.annotation.Nullable;
import io.micronaut.http.annotation.*;
import reactor.core.publisher.Mono;

import java.util.List;

@Controller("/integrations")
public class IntegrationSettingsController {

    private final ListIntegrationConfigsUC listUC;
    private final SaveIntegrationConfigUC saveUC;
    private final ToggleIntegrationConfigUC toggleUC;
    private final DeleteIntegrationConfigUC deleteUC;
    private final TestIntegrationConfigUC testUC;

    public IntegrationSettingsController(
            ListIntegrationConfigsUC listUC,
            SaveIntegrationConfigUC saveUC,
            ToggleIntegrationConfigUC toggleUC,
            DeleteIntegrationConfigUC deleteUC,
            TestIntegrationConfigUC testUC
    ) {
        this.listUC = listUC;
        this.saveUC = saveUC;
        this.toggleUC = toggleUC;
        this.deleteUC = deleteUC;
        this.testUC = testUC;
    }

    @Secured(permissions = {Permission.INTEGRATION_LIST, Permission.INTEGRATION_VIEW})
    @Get
    public Mono<RestResponse<List<IntegrationConfigDto>>> list(@QueryValue @Nullable String category) {
        return listUC.execute(new ListIntegrationConfigsUC.Request(category))
                .collectList()
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Failed to load integration configs: " + err.getMessage())));
    }

    @Secured(permissions = {Permission.INTEGRATION_CREATE})
    @Post
    public Mono<RestResponse<IntegrationConfigDto>> create(@Body SaveIntegrationConfigRequest request) {
        SaveIntegrationConfigRequest createReq = new SaveIntegrationConfigRequest(
                null,
                request.category(),
                request.name(),
                request.provider(),
                request.endpointUrl(),
                request.authType(),
                request.apiKey(),
                request.apiSecret(),
                request.token(),
                request.username(),
                request.password(),
                request.senderId(),
                request.replyTo(),
                request.smtpHost(),
                request.smtpPort(),
                request.useTls(),
                request.httpMethod(),
                request.headersJson(),
                request.testTarget(),
                request.sampleMessage(),
                request.isActive(),
                request.isDefault(),
                request.notes()
        );
        return saveUC.execute(createReq)
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Failed to create configuration: " + err.getMessage())));
    }

    @Secured(permissions = {Permission.INTEGRATION_UPDATE})
    @Put("/{id}")
    public Mono<RestResponse<IntegrationConfigDto>> update(@PathVariable Long id, @Body SaveIntegrationConfigRequest request) {
        SaveIntegrationConfigRequest updateReq = new SaveIntegrationConfigRequest(
                id,
                request.category(),
                request.name(),
                request.provider(),
                request.endpointUrl(),
                request.authType(),
                request.apiKey(),
                request.apiSecret(),
                request.token(),
                request.username(),
                request.password(),
                request.senderId(),
                request.replyTo(),
                request.smtpHost(),
                request.smtpPort(),
                request.useTls(),
                request.httpMethod(),
                request.headersJson(),
                request.testTarget(),
                request.sampleMessage(),
                request.isActive(),
                request.isDefault(),
                request.notes()
        );
        return saveUC.execute(updateReq)
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Failed to update configuration: " + err.getMessage())));
    }

    @Secured(permissions = {Permission.INTEGRATION_UPDATE})
    @Put("/{id}/toggle-active")
    public Mono<RestResponse<IntegrationConfigDto>> toggleActive(@PathVariable Long id) {
        return toggleUC.execute(new ToggleIntegrationConfigUC.Request(id, ToggleIntegrationConfigUC.Action.TOGGLE_ACTIVE))
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Failed to toggle status: " + err.getMessage())));
    }

    @Secured(permissions = {Permission.INTEGRATION_UPDATE})
    @Put("/{id}/set-default")
    public Mono<RestResponse<IntegrationConfigDto>> setDefault(@PathVariable Long id) {
        return toggleUC.execute(new ToggleIntegrationConfigUC.Request(id, ToggleIntegrationConfigUC.Action.SET_DEFAULT))
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Failed to set default configuration: " + err.getMessage())));
    }

    @Secured(permissions = {Permission.INTEGRATION_DELETE})
    @Delete("/{id}")
    public Mono<RestResponse<DeleteIntegrationConfigUC.Response>> delete(@PathVariable Long id) {
        return deleteUC.execute(new DeleteIntegrationConfigUC.Request(id))
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Failed to delete configuration: " + err.getMessage())));
    }

    @Secured(permissions = {Permission.INTEGRATION_TEST, Permission.INTEGRATION_UPDATE, Permission.INTEGRATION_CREATE})
    @Post("/test")
    public Mono<RestResponse<TestIntegrationConfigResponse>> test(@Body TestIntegrationConfigRequest request) {
        return testUC.execute(request)
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Failed to test configuration: " + err.getMessage())));
    }
}
