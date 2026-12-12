package com.puff.tech.setting.usecase;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.core.usecases.UCRequest;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.setting.usecase.request.RoleOrderDto;
import com.puff.tech.usermanagement.service.RoleAccessService;
import io.micronaut.core.annotation.Introspected;
import io.micronaut.serde.annotation.Serdeable;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

@Singleton
public class GetCallerRoleInfoUseCase implements MonoUC<GetCallerRoleInfoUseCase.Request, RoleOrderDto> {

    @Serdeable
    @Introspected
    public record Request() implements UCRequest {
    }

    private final RoleAccessService roleAccessService;

    public GetCallerRoleInfoUseCase(RoleAccessService roleAccessService) {
        this.roleAccessService = roleAccessService;
    }

    @Override
    public Mono<RoleOrderDto> execute(Request request, UseCaseContext context) {
        return roleAccessService.resolveActorRole(context)
                .map(role -> {
                    int order = role.getRoleOrder() != null ? role.getRoleOrder() : 3;
                    return RoleOrderDto.builder()
                            .id(role.getId())
                            .name(role.getName())
                            .description(role.getDescription())
                            .roleOrder(order)
                            .roleCategory(
                                    order == 1
                                            ? "Order 1: Super Admin"
                                            : order == 2
                                                    ? "Order 2: Admin"
                                                    : "Order 3: Less than Admin"
                            )
                            .build();
                });
    }
}
