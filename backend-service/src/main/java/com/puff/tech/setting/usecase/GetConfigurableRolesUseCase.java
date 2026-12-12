package com.puff.tech.setting.usecase;

import com.puff.tech.core.usecases.FluxUC;
import com.puff.tech.core.usecases.UCRequest;
import com.puff.tech.onboarding.repository.UserInfoRepository;
import com.puff.tech.onboarding.repository.UserMemberRepository;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.setting.usecase.request.RoleOrderDto;
import com.puff.tech.usermanagement.repository.UserRoleEntity;
import com.puff.tech.usermanagement.repository.UserRoleRepository;
import com.puff.tech.usermanagement.service.RoleAccessService;
import io.micronaut.core.annotation.Introspected;
import io.micronaut.serde.annotation.Serdeable;
import jakarta.annotation.Nonnull;
import jakarta.inject.Inject;
import jakarta.inject.Singleton;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.util.*;

@Singleton
public class GetConfigurableRolesUseCase implements FluxUC<GetConfigurableRolesUseCase.Request, RoleOrderDto> {

    @Serdeable
    @Introspected
    public record Request() implements UCRequest {}

    private final UserRoleRepository userRoleRepository;
    private final UserMemberRepository userMemberRepository;
    private final RoleAccessService roleAccessService;

    public GetConfigurableRolesUseCase(UserRoleRepository userRoleRepository,
                                       UserMemberRepository userMemberRepository,
                                       RoleAccessService roleAccessService) {
        this.userRoleRepository = userRoleRepository;
        this.userMemberRepository = userMemberRepository;
        this.roleAccessService = roleAccessService;
    }

    @Override
    public Flux<RoleOrderDto> execute(Request request, UseCaseContext context) {
        Long memberId = context != null && context.securityContext() != null ? context.securityContext().memberId() : null;
        String userId = context != null && context.securityContext() != null ? context.securityContext().userId() : "";
        if (userId.isBlank() || memberId == null) {
            return Flux.empty();
        }
        return roleAccessService.resolveActorRole(context)
                .switchIfEmpty(userMemberRepository.findByUserIdAndMemberId(Long.valueOf(userId), memberId)
                        .flatMap(userMember -> {
                            if (userMember.getUser() == null || userMember.getUser().getRole() == null) {
                                return Mono.empty();
                            }
                            try {
                                return userRoleRepository.findById(Integer.valueOf(userMember.getUser().getRole()));
                            } catch (NumberFormatException e) {
                                return Mono.empty();
                            }
                        }))
                .flatMapMany(role -> {
                    List<Integer> targetOrders = getTargetOrders(role);
                    if (targetOrders.isEmpty()) {
                        return Flux.empty();
                    }

                    return userRoleRepository.findByMemberId(memberId)
                            .filter(r -> r.getRoleOrder() != null && targetOrders.contains(r.getRoleOrder()))
                            .map(r -> RoleOrderDto.builder()
                                    .id(r.getId())
                                    .name(r.getName())
                                    .description(r.getDescription())
                                    .roleOrder(r.getRoleOrder())
                                    .roleCategory(r.getRoleOrder() == 1
                                            ? "Order 1: Super Admin"
                                            : r.getRoleOrder() == 2
                                                    ? "Order 2: Admin"
                                                    : "Order 3: Less than Admin")
                                    .build());
                })
                .sort(Comparator.comparingInt((RoleOrderDto r) -> r.roleOrder() != null ? r.roleOrder() : 99)
                        .thenComparing(RoleOrderDto::name));
    }

    @Nonnull
    private static List<Integer> getTargetOrders(UserRoleEntity role) {
        Integer roleOrder = role.getRoleOrder();
        List<Integer> targetOrders = new ArrayList<>();

        if (roleOrder != null) {
            if (roleOrder == 1) {
                // Find all roles having order 1 and 2
                targetOrders = List.of(1, 2);
            } else if (roleOrder == 2) {
                // Find all roles having order 3
                targetOrders = List.of(3);
            }
        }
        return targetOrders;
    }

    public Mono<Integer> resolveCallerRoleOrder(UseCaseContext context, String fallbackRoleName) {
        if (context != null && context.isAuthenticated()) {
            return roleAccessService.resolveActorRole(context)
                    .map(role -> role.getRoleOrder() != null ? role.getRoleOrder() : 3)
                    .onErrorResume(err -> resolveCallerRoleOrder(fallbackRoleName));
        }
        return resolveCallerRoleOrder(fallbackRoleName);
    }

    public Mono<Integer> resolveCallerRoleOrder(String roleName) {
        if (roleName == null) return Mono.just(3);
        String normalized = roleName.trim().toUpperCase();
        if (normalized.equals("SUPER ADMIN") || normalized.equals("SUPERADMIN")) {
            return Mono.just(1);
        }
        if (normalized.equals("ADMIN")) {
            return Mono.just(2);
        }

        return userRoleRepository.findByName(roleName)
                .map(r -> r.getRoleOrder() != null ? r.getRoleOrder() : 3)
                .defaultIfEmpty(3);
    }



}
