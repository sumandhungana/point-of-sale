package com.puff.tech.setting.usecase;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.setting.DashboardSettingsConverter;
import com.puff.tech.setting.repository.DashboardSettingsRepository;
import com.puff.tech.setting.usecase.request.DashboardSettingUCDto;
import com.puff.tech.setting.usecase.request.GetDashboardSettingUCRequest;
import com.puff.tech.usermanagement.repository.UserRoleRepository;
import com.puff.tech.usermanagement.service.RoleAccessService;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

@Singleton
public class GetDashboardSettingsUseCase implements MonoUC<GetDashboardSettingUCRequest, DashboardSettingUCDto> {

    private final DashboardSettingsRepository dashboardSettingsRepository;
    private final UserRoleRepository userRoleRepository;
    private final RoleAccessService roleAccessService;

    public GetDashboardSettingsUseCase(DashboardSettingsRepository dashboardSettingsRepository,
                                       UserRoleRepository userRoleRepository,
                                       RoleAccessService roleAccessService) {
        this.dashboardSettingsRepository = dashboardSettingsRepository;
        this.userRoleRepository = userRoleRepository;
        this.roleAccessService = roleAccessService;
    }

    @Override
    public Mono<DashboardSettingUCDto> execute(GetDashboardSettingUCRequest request, UseCaseContext context) {
        Long memberId = context != null && context.securityContext() != null
                ? context.securityContext().memberId()
                : null;
        String requestedRole = request != null && request.roleName() != null && !request.roleName().isBlank()
                ? request.roleName().trim()
                : null;

        if (requestedRole != null) {
            return resolveRoleOrder(memberId, requestedRole)
                    .flatMap(order -> dashboardSettingsRepository.findExactByMemberAndRole(memberId, requestedRole)
                            .map(DashboardSettingsConverter::toDto)
                            .switchIfEmpty(Mono.just(DashboardSettingsConverter.createDefaultDto(requestedRole, order))));
        }

        return roleAccessService.resolveActorRole(context)
                .flatMap(actorRole -> {
                    String callerRoleName = actorRole.getName() != null && !actorRole.getName().isBlank()
                            ? actorRole.getName()
                            : "Admin";
                    int callerOrder = actorRole.getRoleOrder() != null ? actorRole.getRoleOrder() : 3;
                    return dashboardSettingsRepository.findExactByMemberAndRole(memberId, callerRoleName)
                            .switchIfEmpty(dashboardSettingsRepository.findEffectiveSetting(memberId, callerRoleName, callerOrder))
                            .map(DashboardSettingsConverter::toDto)
                            .switchIfEmpty(Mono.just(DashboardSettingsConverter.createDefaultDto(callerRoleName, callerOrder)));
                })
                .onErrorResume(err -> {
                    String fallbackRole = context != null && context.securityContext() != null
                            && context.securityContext().roles() != null
                            && !context.securityContext().roles().isEmpty()
                            ? context.securityContext().roles().getFirst()
                            : "Admin";
                    int fallbackOrder = deriveFallbackOrder(fallbackRole);
                    return dashboardSettingsRepository.findEffectiveSetting(memberId, fallbackRole, fallbackOrder)
                            .map(DashboardSettingsConverter::toDto)
                            .switchIfEmpty(Mono.just(DashboardSettingsConverter.createDefaultDto(fallbackRole, fallbackOrder)));
                });
    }

    private Mono<Integer> resolveRoleOrder(Long memberId, String roleName) {
        Mono<Integer> byMember = memberId != null
                ? userRoleRepository.findByMemberId(memberId)
                        .filter(r -> r.getName() != null && r.getName().equalsIgnoreCase(roleName))
                        .next()
                        .mapNotNull(r -> r.getRoleOrder())
                : Mono.empty();

        return byMember
                .switchIfEmpty(userRoleRepository.findByName(roleName).mapNotNull(r -> r.getRoleOrder()))
                .defaultIfEmpty(deriveFallbackOrder(roleName));
    }

    private static int deriveFallbackOrder(String roleName) {
        if (roleName == null) return 3;
        String normalized = roleName.trim().toUpperCase();
        if ("SUPER ADMIN".equals(normalized) || "SUPERADMIN".equals(normalized)) return 1;
        if ("ADMIN".equals(normalized)) return 2;
        return 3;
    }
}

