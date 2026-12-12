package com.puff.tech.onboarding.usecase.flush;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.core.utils.JwtTokenInfo;
import com.puff.tech.core.utils.JwtUtils;
import com.puff.tech.onboarding.repository.*;
import com.puff.tech.onboarding.service.OwnKhataBookAccessService;
import com.puff.tech.onboarding.usecase.userlogin.LoginUserUseCaseResponse;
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
public class FlushTokenUC implements MonoUC<FlushTokenUCRequest, LoginUserUseCaseResponse> {

    private final UserInfoRepository userInfoRepository;
    private final MemberRepository memberRepository;
    private final UserMemberRepository userMemberRepository;
    private final UserRoleRepository userRoleRepository;
    private final RecycleBinRepository recycleBinRepository;

    public FlushTokenUC(UserInfoRepository userInfoRepository,
                        MemberRepository memberRepository,
                        UserMemberRepository userMemberRepository,
                        UserRoleRepository userRoleRepository,
                        RecycleBinRepository recycleBinRepository) {
        this.userInfoRepository = userInfoRepository;
        this.memberRepository = memberRepository;
        this.userMemberRepository = userMemberRepository;
        this.userRoleRepository = userRoleRepository;
        this.recycleBinRepository = recycleBinRepository;
    }

    @Override
    public Mono<LoginUserUseCaseResponse> execute(FlushTokenUCRequest request, UseCaseContext context) {
        Long userId = Long.parseLong(context.securityContext().userId());
        Long refMember = request.refMemberId() == 0 ? request.memberId() : request.refMemberId();

        return Mono.from(userInfoRepository.findById(userId))
                .switchIfEmpty(Mono.error(new Throwable("User Not Found")))
                .flatMap(userInfo -> {
                    if (Boolean.TRUE.equals(userInfo.getOwnKhataBookOnly())) {
                        return Mono.error(new IllegalStateException(
                                "Users restricted to their own KhataBook cannot switch organizations or KhataBooks"));
                    }
                    return Mono.from(memberRepository.findById(request.memberId()))
                            .switchIfEmpty(Mono.error(new Throwable("Child Member Not Found")))
                            .flatMap(member -> verifySwitchAuthorization(userId, member, refMember)
                                    .then(checkRecycleBin(member, refMember)))
                            .flatMap(member -> {
                                Mono<UserRoleEntity> roleMono = (userInfo.getRole() != null && !userInfo.getRole().isBlank())
                                        ? Mono.from(userRoleRepository.findById(Integer.valueOf(userInfo.getRole())))
                                        .defaultIfEmpty(new UserRoleEntity())
                                        : Mono.just(new UserRoleEntity());
                                return roleMono.map(role -> mapToResponse(userInfo, member, role));
                            });
                });
    }

    private Mono<Void> verifySwitchAuthorization(Long userId, MemberEntity targetMember, Long refMember) {
        Long memberRoot = (targetMember.getRefMemberId() == null || targetMember.getRefMemberId() == 0L)
                ? targetMember.getId()
                : targetMember.getRefMemberId();
        if (!Objects.equals(memberRoot, refMember)) {
            return Mono.error(new Throwable("Invalid Member Id Found for reference member"));
        }

        Mono<Boolean> directLinkMono = userMemberRepository
                .existsByUserIdAndMemberId(userId, targetMember.getId())
                .defaultIfEmpty(false);

        Mono<Boolean> parentLinkMono = (targetMember.getRefMemberId() != null && targetMember.getRefMemberId() > 0)
                ? userMemberRepository.existsByUserIdAndMemberId(userId, targetMember.getRefMemberId()).defaultIfEmpty(false)
                : Mono.just(false);

        return Mono.zip(directLinkMono, parentLinkMono)
                .flatMap(tuple -> {
                    if (Boolean.TRUE.equals(tuple.getT1()) || Boolean.TRUE.equals(tuple.getT2())) {
                        return Mono.empty();
                    }
                    return Mono.error(new IllegalStateException(
                            "You do not have access to switch to this KhataBook"));
                });
    }

    private Mono<MemberEntity> checkRecycleBin(MemberEntity member, Long refMember) {
        return Mono.zip(
                        recycleBinRepository
                                .existsByEntityTypeAndEntityIdAndRestoredFalse(RecycleBinEntityType.KHATABOOK, member.getId())
                                .defaultIfEmpty(false),
                        recycleBinRepository
                                .existsByEntityTypeAndEntityIdAndRestoredFalse(RecycleBinEntityType.ORGANIZATION, member.getId())
                                .defaultIfEmpty(false),
                        recycleBinRepository
                                .existsByEntityTypeAndEntityIdAndRestoredFalse(RecycleBinEntityType.ORGANIZATION, refMember)
                                .defaultIfEmpty(false)
                )
                .map(tuple ->
                        Boolean.TRUE.equals(tuple.getT1())
                                || Boolean.TRUE.equals(tuple.getT2())
                                || Boolean.TRUE.equals(tuple.getT3())
                )
                .flatMap(inRecycleBin -> Boolean.TRUE.equals(inRecycleBin)
                        ? Mono.error(new IllegalStateException("This KhataBook or Organization is in the Recycle Bin. Restore it before switching."))
                        : Mono.just(member));
    }

    private LoginUserUseCaseResponse mapToResponse(UserInfoEntity user, MemberEntity member, UserRoleEntity role) {
        Long memberId = Objects.nonNull(member) ? member.getId() : null;
        String orgName = Objects.nonNull(member) ? member.getOrganizationName() : null;
        boolean ownKhataBookOnly = Boolean.TRUE.equals(user.getOwnKhataBookOnly());
        List<UserPermissionEntity> permissionEntities = Objects.nonNull(role.getPermissions())
                ? role.getPermissions()
                : Collections.emptyList();

        List<String> rawPermissions = permissionEntities.stream()
                .filter(p -> Objects.nonNull(p.getPermissions()))
                .flatMap(p -> p.getPermissions().stream())
                .distinct()
                .toList();

        List<String> permissionsList = ownKhataBookOnly
                ? OwnKhataBookAccessService.filterPermissionListForOwnKhataBookOnly(rawPermissions)
                : rawPermissions;

        String modules = permissionEntities.stream()
                .filter(p -> !ownKhataBookOnly || !OwnKhataBookAccessService.isModuleRestrictedForOwnKhataBookOnly(p.getModule()))
                .map(UserPermissionEntity::getModule)
                .filter(Objects::nonNull)
                .distinct()
                .collect(Collectors.joining(","));

        String roleName = Objects.nonNull(role.getName()) ? role.getName() : user.getRole();
        return new LoginUserUseCaseResponse(
                JwtUtils.generateToken(prepareJwtTokenInfo(user, memberId)),
                "Success Prepare new Token",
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
