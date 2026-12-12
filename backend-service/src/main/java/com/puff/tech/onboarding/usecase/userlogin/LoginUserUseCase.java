package com.puff.tech.onboarding.usecase.userlogin;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.core.utils.JwtUtils;
import com.puff.tech.core.utils.SecurityUtils;
import com.puff.tech.core.utils.JwtTokenInfo;
import com.puff.tech.onboarding.repository.*;
import com.puff.tech.onboarding.service.OwnKhataBookAccessService;
import com.puff.tech.recyclebin.enums.RecycleBinEntityType;
import com.puff.tech.recyclebin.repository.RecycleBinRepository;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.usermanagement.repository.UserPermissionEntity;
import com.puff.tech.usermanagement.repository.UserRoleEntity;
import com.puff.tech.usermanagement.repository.UserRoleRepository;
import com.puff.tech.usermanagement.usecase.permissions.payload.GetPermissionsUCResponse;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

import java.util.Collections;
import java.util.List;
import java.util.Objects;
import java.util.stream.Collectors;

@Singleton
public class LoginUserUseCase implements MonoUC<LoginUserUseCaseRequest,LoginUserUseCaseResponse> {

    private final UserInfoRepository userInfoRepository;
    private final UserMemberRepository userMemberRepository;
    private final UserRoleRepository userRoleRepository;
    private final RecycleBinRepository recycleBinRepository;

    public LoginUserUseCase(UserInfoRepository userInfoRepository,
                            UserMemberRepository userMemberRepository,
                            UserRoleRepository userRoleRepository,
                            RecycleBinRepository recycleBinRepository){
        this.userInfoRepository = userInfoRepository;
        this.userMemberRepository = userMemberRepository;
        this.userRoleRepository = userRoleRepository;
        this.recycleBinRepository = recycleBinRepository;
    }

    @Override
    public Mono<LoginUserUseCaseResponse> execute(LoginUserUseCaseRequest request, UseCaseContext context) {
        return userInfoRepository.findByUserId(request.username())
                .switchIfEmpty(Mono.error(new IllegalArgumentException("Invalid username")))
                .filter(userInfo -> userInfo.getEnable() == true)
                .switchIfEmpty(Mono.error(new Throwable("User Is not Active. Please contact Administrator")))
                .filter(userInfoEntity -> SecurityUtils.verifyPassword(request.password(), userInfoEntity.getPassword()))
                .switchIfEmpty(Mono.error(new IllegalArgumentException("Invalid password")))
                .flatMap(userInfoEntity -> recycleBinRepository
                        .existsByEntityTypeAndEntityIdAndRestoredFalse(RecycleBinEntityType.USER, userInfoEntity.getId())
                        .defaultIfEmpty(false)
                        .flatMap(userDeleted -> {
                            if (Boolean.TRUE.equals(userDeleted)) {
                                return Mono.error(new IllegalStateException(
                                        "This user account has been moved to the Recycle Bin. Please contact your administrator to restore it."));
                            }
                            return Mono.just(userInfoEntity);
                        }))
                .flatMap(userInfoEntity ->
                        // 1. Fetch Member/Organization details deterministically:
                        // Prefer primary/root organization when a parent user is linked to multiple KhataBooks;
                        // for an ownKhataBookOnly user, their sole link is their Own KhataBook.
                        userMemberRepository.findByUserOrderByIdAsc(userInfoEntity)
                                .map(UserMemberEntity::getMember)
                                .filter(Objects::nonNull)
                                .collectList()
                                .map(members -> selectInitialMember(members, Boolean.TRUE.equals(userInfoEntity.getOwnKhataBookOnly())))
                                .flatMap(member -> {
                                    Long memberId = Objects.nonNull(member) ? member.getId() : null;

                                    Mono<Boolean> blockedByRecycleBinMono = (memberId != null)
                                            ? Mono.zip(
                                                    recycleBinRepository
                                                            .existsByEntityTypeAndEntityIdAndRestoredFalse(RecycleBinEntityType.ORGANIZATION, memberId)
                                                            .defaultIfEmpty(false),
                                                    recycleBinRepository
                                                            .existsByEntityTypeAndEntityIdAndRestoredFalse(RecycleBinEntityType.KHATABOOK, memberId)
                                                            .defaultIfEmpty(false),
                                                    (orgDeleted, khataDeleted) -> Boolean.TRUE.equals(orgDeleted) || Boolean.TRUE.equals(khataDeleted)
                                            )
                                            : Mono.just(false);

                                    return blockedByRecycleBinMono.flatMap(isDeleted -> {
                                        if (Boolean.TRUE.equals(isDeleted)) {
                                            return Mono.error(new IllegalStateException(
                                                    "This organization has been moved to the Recycle Bin. Please contact your administrator to restore it."));
                                        }

                                        // 2. Fetch UserRoleEntity with joined permissions by role id
                                        Mono<UserRoleEntity> roleMono = (memberId != null && userInfoEntity.getRole() != null && !userInfoEntity.getRole().isBlank())
                                                ? userRoleRepository.findById(Integer.valueOf(userInfoEntity.getRole()))
                                                .defaultIfEmpty(new UserRoleEntity())
                                                : Mono.just(new UserRoleEntity());

                                        return roleMono.map(role -> mapToResponse(userInfoEntity, member, role));
                                    });
                                })
                );
    }

    private static MemberEntity selectInitialMember(List<MemberEntity> members, boolean ownKhataBookOnly) {
        if (members == null || members.isEmpty()) {
            return new MemberEntity();
        }
        if (ownKhataBookOnly) {
            return members.stream()
                    .filter(m -> m.getRefMemberId() != null && m.getRefMemberId() > 0)
                    .findFirst()
                    .orElse(members.getFirst());
        }
        return members.stream()
                .filter(m -> m.getRefMemberId() == null || m.getRefMemberId() == 0L)
                .findFirst()
                .orElse(members.getFirst());
    }

    private LoginUserUseCaseResponse mapToResponse(UserInfoEntity user, MemberEntity member, UserRoleEntity role) {
        Long memberId = Objects.nonNull(member) ? member.getId() : null;
        String orgName = Objects.nonNull(member) ? member.getOrganizationName() : null;
        boolean ownKhataBookOnly = Boolean.TRUE.equals(user.getOwnKhataBookOnly());
        List<UserPermissionEntity> permissionEntities = Objects.nonNull(role.getPermissions())
                ? role.getPermissions()
                : Collections.emptyList();

        // Flatten nested permission lists and enforce Own-KhataBook-only restrictions if applicable
        List<String> rawPermissions = permissionEntities.stream()
                .filter(p -> Objects.nonNull(p.getPermissions()))
                .flatMap(p -> p.getPermissions().stream())
                .distinct()
                .toList();

        List<String> permissionsList = ownKhataBookOnly
                ? OwnKhataBookAccessService.filterPermissionListForOwnKhataBookOnly(rawPermissions)
                : rawPermissions;

        // Collect modules into a single distinct string (e.g., "user,customer")
        String modules = permissionEntities.stream()
                .filter(p -> !ownKhataBookOnly || !OwnKhataBookAccessService.isModuleRestrictedForOwnKhataBookOnly(p.getModule()))
                .map(UserPermissionEntity::getModule)
                .filter(Objects::nonNull)
                .distinct()
                .collect(Collectors.joining(","));

        String roleName = Objects.nonNull(role.getName()) ? role.getName() : user.getRole();
        return new LoginUserUseCaseResponse(
                JwtUtils.generateToken(prepareJwtTokenInfo(user, memberId)),
                "Success Authenticate",
                LoginUserUseCaseResponse.UserInfo.builder()
                        .id(user.getId())
                        .userId(user.getUserId())
                        .userName(user.getUserName())
                        .email(user.getEmail())
                        .memberId(memberId)
                        .organizationName(orgName)
                        .role(roleName)
                        .roleOrder(role.getRoleOrder())
                        .permissionResponse(GetPermissionsUCResponse.builder()
                                .module(modules)
                                .permissions(permissionsList)
                                .build())
                        .enabled(user.getEnable())
                        .ownKhataBookOnly(ownKhataBookOnly)
                        .build()
        );
    }

    private static JwtTokenInfo prepareJwtTokenInfo(UserInfoEntity userInfo, Long memberId) {
        return new JwtTokenInfo(
                userInfo.getUserId(),
                userInfo.getId().toString(),
                userInfo.getUserName(),
                userInfo.getRole(),
                userInfo.getPermission(),
                userInfo.getEnable(),
                memberId // Pass memberId into JWT payload
        );
    }
}
