package com.puff.tech.onboarding.usecase.user.update;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.core.utils.JsonUtils;
import com.puff.tech.core.utils.SecurityUtils;
import com.puff.tech.onboarding.repository.UserInfoEntity;
import com.puff.tech.onboarding.repository.UserInfoRepository;
import com.puff.tech.onboarding.service.UserAccountAccessService;
import com.puff.tech.recyclebin.enums.RecycleBinEntityType;
import com.puff.tech.recyclebin.repository.RecycleBinRepository;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.usermanagement.repository.UserPermissionEntity;
import com.puff.tech.usermanagement.repository.UserRoleEntity;
import com.puff.tech.usermanagement.repository.UserRoleRepository;
import io.micronaut.transaction.annotation.Transactional;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

import java.util.Objects;

@Singleton
public class UpdateUserUC implements MonoUC<UpdateUserUCRequest, UpdateUserUCResponse> {

    private final UserInfoRepository userInfoRepository;
    private final UserAccountAccessService userAccountAccessService;
    private final UserRoleRepository userRoleRepository;
    private final RecycleBinRepository recycleBinRepository;

    public UpdateUserUC(UserInfoRepository userInfoRepository,
                        UserAccountAccessService userAccountAccessService,
                        UserRoleRepository userRoleRepository,
                        RecycleBinRepository recycleBinRepository) {
        this.userInfoRepository = userInfoRepository;
        this.userAccountAccessService = userAccountAccessService;
        this.userRoleRepository = userRoleRepository;
        this.recycleBinRepository = recycleBinRepository;
    }

    @Override
    @Transactional
    public Mono<UpdateUserUCResponse> execute(UpdateUserUCRequest request, UseCaseContext context) {
        if (context == null || !context.isAuthenticated()) {
            return Mono.error(new IllegalStateException("Unauthenticated request"));
        }
        if (request == null || request.id() == null) {
            return Mono.error(new IllegalArgumentException("User ID is required for update"));
        }

        Long memberId = context.securityContext().memberId();
        String updatedBy = context.securityContext().subject();
        if (memberId == null) {
            return Mono.error(new IllegalStateException("Active organization context is required"));
        }

        return userAccountAccessService.evaluateForTargetUser(request.id(), context)
                .flatMap(loaded -> {
                    if (!loaded.evaluation().editable()) {
                        return Mono.error(new IllegalStateException(
                                loaded.evaluation().lockReason() != null
                                        ? loaded.evaluation().lockReason()
                                        : UserAccountAccessService.MAIN_USER_LOCK_REASON));
                    }
                    return recycleBinRepository
                            .existsByEntityTypeAndEntityIdAndRestoredFalse(RecycleBinEntityType.USER, request.id())
                            .defaultIfEmpty(false);
                })
                .flatMap(inRecycleBin -> {
                    if (Boolean.TRUE.equals(inRecycleBin)) {
                        return Mono.error(new IllegalStateException("Cannot edit a user in the Recycle Bin. Restore the user first."));
                    }
                    return Mono.from(userInfoRepository.findById(request.id()))
                            .switchIfEmpty(Mono.error(new IllegalStateException("User not found with ID: " + request.id())));
                })
                .flatMap(existingUser -> validateEmailUniqueness(existingUser, request.email())
                        .then(applyUpdatesAndSave(existingUser, request, memberId, updatedBy)));
    }

    private Mono<Void> validateEmailUniqueness(UserInfoEntity existingUser, String newEmail) {
        if (newEmail == null || newEmail.isBlank()) {
            return Mono.empty();
        }
        String trimmedEmail = newEmail.trim();
        if (existingUser.getEmail() != null && trimmedEmail.equalsIgnoreCase(existingUser.getEmail())) {
            return Mono.empty();
        }
        return userInfoRepository.findByUserId(trimmedEmail)
                .flatMap(conflict -> !Objects.equals(conflict.getId(), existingUser.getId())
                        ? Mono.error(new IllegalArgumentException("Another user already uses email: " + trimmedEmail))
                        : Mono.empty());
    }

    private Mono<UpdateUserUCResponse> applyUpdatesAndSave(
            UserInfoEntity user,
            UpdateUserUCRequest request,
            Long memberId,
            String updatedBy
    ) {
        if (request.userName() != null && !request.userName().isBlank()) {
            user.setUserName(request.userName().trim());
        }
        if (request.email() != null && !request.email().isBlank()) {
            String trimmedEmail = request.email().trim();
            user.setEmail(trimmedEmail);
            user.setUserId(trimmedEmail);
        }
        if (request.phoneNumber() != null) {
            String trimmedPhone = request.phoneNumber().trim();
            user.setPhoneNumber(trimmedPhone.isEmpty() ? null : trimmedPhone);
        }
        if (request.enable() != null) {
            user.setEnable(request.enable());
        }
        if (request.password() != null && !request.password().isBlank()) {
            String rawPassword = request.password().trim();
            if (rawPassword.length() < 6) {
                return Mono.error(new IllegalArgumentException("Password must be at least 6 characters long"));
            }
            user.setPassword(SecurityUtils.hashPassword(rawPassword));
        }
        user.setUpdatedBy(updatedBy);

        if (request.role() != null && !request.role().isBlank()) {
            return resolveRole(request.role().trim())
                    .flatMap(role -> {
                        if (role.getId() != null) {
                            user.setRole(String.valueOf(role.getId()));
                            if (role.getPermissions() != null && !role.getPermissions().isEmpty()) {
                                String permissionIds = JsonUtils.toJsonString(
                                        role.getPermissions()
                                                .stream()
                                                .map(UserPermissionEntity::getId)
                                                .toList()
                                );
                                user.setPermission(permissionIds);
                            } else {
                                user.setPermission(null);
                            }
                        } else {
                            user.setRole(request.role().trim());
                        }
                        return Mono.from(userInfoRepository.update(user))
                                .map(saved -> toResponse(saved, memberId));
                    });
        }

        return Mono.from(userInfoRepository.update(user))
                .map(saved -> toResponse(saved, memberId));
    }

    private Mono<UserRoleEntity> resolveRole(String roleInput) {
        try {
            Integer roleId = Integer.valueOf(roleInput);
            return userRoleRepository.findById(roleId)
                    .switchIfEmpty(userRoleRepository.findByName(roleInput))
                    .defaultIfEmpty(new UserRoleEntity());
        } catch (NumberFormatException e) {
            return userRoleRepository.findByName(roleInput)
                    .defaultIfEmpty(new UserRoleEntity());
        }
    }

    private static UpdateUserUCResponse toResponse(UserInfoEntity user, Long memberId) {
        return UpdateUserUCResponse.builder()
                .id(user.getId())
                .userId(user.getId())
                .userName(user.getUserName())
                .email(user.getEmail())
                .phoneNumber(user.getPhoneNumber())
                .role(user.getRole())
                .isActive(user.getEnable() != null && user.getEnable())
                .memberId(memberId)
                .updatedBy(user.getUpdatedBy())
                .updatedAt(user.getUpdatedAt())
                .message("User updated successfully")
                .build();
    }
}
