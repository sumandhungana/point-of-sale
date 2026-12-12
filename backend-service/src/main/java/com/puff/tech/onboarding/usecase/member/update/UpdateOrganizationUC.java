package com.puff.tech.onboarding.usecase.member.update;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.core.utils.JsonUtils;
import com.puff.tech.onboarding.repository.*;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.security.UserSecurityContext;
import com.puff.tech.usermanagement.repository.UserPermissionEntity;
import com.puff.tech.usermanagement.repository.UserRoleRepository;
import jakarta.inject.Singleton;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import reactor.core.publisher.Mono;

import java.util.Optional;

@Singleton
public class UpdateOrganizationUC implements MonoUC<UpdateOrganizationUCRequest, UpdateOrganizationUCResponse> {

    private static final Logger LOG = LoggerFactory.getLogger(UpdateOrganizationUC.class);
    private final MemberRepository memberRepository;
    private final UserInfoRepository userInfoRepository;
    private final UserMemberRepository userMemberRepository;
    private final UserRoleRepository userRoleRepository;

    public UpdateOrganizationUC(MemberRepository memberRepository,
                                UserInfoRepository userInfoRepository,
                                UserMemberRepository userMemberRepository,
                                UserRoleRepository userRoleRepository) {
        this.memberRepository = memberRepository;
        this.userInfoRepository = userInfoRepository;
        this.userMemberRepository = userMemberRepository;
        this.userRoleRepository = userRoleRepository;
    }

    @Override
    public Mono<UpdateOrganizationUCResponse> execute(UpdateOrganizationUCRequest request, UseCaseContext context) {
        if (request == null || request.id() == null) {
            return Mono.error(new IllegalArgumentException("Organization ID is required for update"));
        }

        String updatedBy = Optional.ofNullable(context)
                .map(UseCaseContext::securityContext)
                .map(UserSecurityContext::subject)
                .filter(subject -> !subject.isBlank())
                .orElse("Admin");

        return Mono.from(memberRepository.findById(request.id()))
                .switchIfEmpty(Mono.error(new IllegalStateException("Organization not found with ID: " + request.id())))
                .flatMap(member -> {
                    if (request.organizationName() != null && !request.organizationName().isBlank()) {
                        member.setOrganizationName(request.organizationName().trim());
                    }
                    if (request.panVatNumber() != null) {
                        member.setPanVatNumber(request.panVatNumber().trim());
                    }
                    if (request.organizationType() != null) {
                        member.setOrganizationType(request.organizationType().trim());
                    }
                    if (request.branch() != null) {
                        member.setBranch(request.branch().trim());
                    }
                    if (request.organizationAddress() != null) {
                        member.setOrganizationAddress(request.organizationAddress().trim());
                    }
                    if (request.organizationEmail() != null) {
                        member.setOrganizationEmail(request.organizationEmail().trim());
                    }
                    if (request.organizationContactNumber() != null) {
                        member.setOrganizationContactNumber(request.organizationContactNumber().trim());
                    }
                    if (request.notes() != null) {
                        member.setNotes(request.notes().trim());
                    }
                    member.setUpdatedBy(updatedBy);

                    return Mono.from(memberRepository.update(member))
                            .flatMap(savedMember -> updateUserRoleAndStatus(savedMember, request, updatedBy));
                })
                .doOnError(err -> LOG.error("Failed to update organization {}: ", request.id(), err))
                .onErrorResume(Mono::error);
    }

    private Mono<UpdateOrganizationUCResponse> updateUserRoleAndStatus(
            MemberEntity savedMember,
            UpdateOrganizationUCRequest request,
            String updatedBy
    ) {
        Mono<UserInfoEntity> userMono = (request.userId() != null)
                ? Mono.from(userInfoRepository.findById(request.userId()))
                : userMemberRepository.findByMemberId(savedMember.getId())
                        .next()
                        .flatMap(um -> {
                            if (um.getUser() != null && um.getUser().getId() != null) {
                                return Mono.from(userInfoRepository.findById(um.getUser().getId()));
                            }
                            return Mono.empty();
                        });

        return userMono
                .flatMap(user -> {
                    boolean changed = false;
                    if (request.isActive() != null) {
                        user.setEnable(request.isActive());
                        changed = true;
                    }

                    if (request.roleId() != null && !request.roleId().isBlank()) {
                        return userRoleRepository.findById(Integer.valueOf(request.roleId()))
                                .flatMap(role -> {
                                    user.setRole(String.valueOf(role.getId()));
                                    if (role.getPermissions() != null && !role.getPermissions().isEmpty()) {
                                        String permissionIds = JsonUtils.toJsonString(
                                                role.getPermissions()
                                                        .stream()
                                                        .map(UserPermissionEntity::getId)
                                                        .toList()
                                        );
                                        user.setPermission(permissionIds);
                                    }
                                    user.setUpdatedBy(updatedBy);
                                    return Mono.from(userInfoRepository.update(user))
                                            .map(savedUser -> buildResponse(savedMember, savedUser.getRole(), role.getName(), savedUser.getEnable()));
                                })
                                .switchIfEmpty(Mono.defer(() -> {
                                    user.setRole(request.roleId());
                                    user.setUpdatedBy(updatedBy);
                                    return Mono.from(userInfoRepository.update(user))
                                            .map(savedUser -> buildResponse(savedMember, savedUser.getRole(), savedUser.getRole(), savedUser.getEnable()));
                                }));
                    }

                    if (changed) {
                        user.setUpdatedBy(updatedBy);
                        return Mono.from(userInfoRepository.update(user))
                                .flatMap(savedUser -> resolveRoleNameAndBuild(savedMember, savedUser));
                    }

                    return resolveRoleNameAndBuild(savedMember, user);
                })
                .defaultIfEmpty(buildResponse(savedMember, request.roleId(), null, request.isActive() != null ? request.isActive() : true));
    }

    private Mono<UpdateOrganizationUCResponse> resolveRoleNameAndBuild(MemberEntity member, UserInfoEntity user) {
        if (user.getRole() == null || user.getRole().isBlank()) {
            return Mono.just(buildResponse(member, null, null, user.getEnable()));
        }
        try {
            return userRoleRepository.findById(Integer.valueOf(user.getRole()))
                    .map(role -> buildResponse(member, user.getRole(), role.getName(), user.getEnable()))
                    .defaultIfEmpty(buildResponse(member, user.getRole(), user.getRole(), user.getEnable()))
                    .onErrorResume(e -> Mono.just(buildResponse(member, user.getRole(), user.getRole(), user.getEnable())));
        } catch (Exception e) {
            return Mono.just(buildResponse(member, user.getRole(), user.getRole(), user.getEnable()));
        }
    }

    private UpdateOrganizationUCResponse buildResponse(
            MemberEntity member,
            String roleId,
            String roleName,
            Boolean isActive
    ) {
        return UpdateOrganizationUCResponse.builder()
                .id(member.getId())
                .organizationName(member.getOrganizationName())
                .panVatNumber(member.getPanVatNumber())
                .organizationType(member.getOrganizationType())
                .branch(member.getBranch())
                .organizationAddress(member.getOrganizationAddress())
                .organizationEmail(member.getOrganizationEmail())
                .organizationContactNumber(member.getOrganizationContactNumber())
                .notes(member.getNotes())
                .roleId(roleId)
                .roleName(roleName)
                .isActive(isActive != null ? isActive : true)
                .message("Organization updated successfully")
                .build();
    }
}
