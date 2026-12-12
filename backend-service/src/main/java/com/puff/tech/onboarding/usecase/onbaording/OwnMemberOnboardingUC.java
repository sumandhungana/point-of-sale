package com.puff.tech.onboarding.usecase.onbaording;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.core.utils.JsonUtils;
import com.puff.tech.core.utils.SecurityUtils;
import com.puff.tech.onboarding.repository.*;
import com.puff.tech.onboarding.service.OwnKhataBookAccessService;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.usermanagement.enums.Module;
import com.puff.tech.usermanagement.enums.Permission;
import com.puff.tech.usermanagement.enums.Status;
import com.puff.tech.usermanagement.repository.UserPermissionEntity;
import com.puff.tech.usermanagement.repository.UserPermissionRepository;
import com.puff.tech.usermanagement.repository.UserRoleEntity;
import com.puff.tech.usermanagement.repository.UserRoleRepository;
import io.micronaut.transaction.annotation.Transactional;
import jakarta.inject.Singleton;
import reactor.core.publisher.Mono;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Onboards an Own KhataBook ({@code refMemberId = currentMemberId}) together with a
 * dedicated user account whose login access is restricted exclusively to that KhataBook
 * ({@code ownKhataBookOnly = true}).
 */
@Singleton
public class OwnMemberOnboardingUC implements MonoUC<OwnMemberOnboardingUCRequest, OwnMemberOnboardingUCResponse> {

    public static final String DEFAULT_KHATABOOK_ROLE_SENTINEL = "OWN_KHATABOOK_DEFAULT";

    private final UserMemberRepository userMemberRepository;
    private final MemberRepository memberRepository;
    private final UserInfoRepository userInfoRepository;
    private final UserRoleRepository userRoleRepository;
    private final UserPermissionRepository userPermissionRepository;

    public OwnMemberOnboardingUC(UserMemberRepository userMemberRepository,
                                 MemberRepository memberRepository,
                                 UserInfoRepository userInfoRepository,
                                 UserRoleRepository userRoleRepository,
                                 UserPermissionRepository userPermissionRepository) {
        this.userMemberRepository = userMemberRepository;
        this.memberRepository = memberRepository;
        this.userInfoRepository = userInfoRepository;
        this.userRoleRepository = userRoleRepository;
        this.userPermissionRepository = userPermissionRepository;
    }

    @Override
    @Transactional
    public Mono<OwnMemberOnboardingUCResponse> execute(OwnMemberOnboardingUCRequest request, UseCaseContext context) {
        if (context == null || !context.isAuthenticated()) {
            return Mono.error(new IllegalStateException("Authentication is required"));
        }

        String callerUserIdStr = context.securityContext().userId();
        Long refMemberId = context.securityContext().memberId();
        String createdBy = (context.securityContext().subject() != null && !context.securityContext().subject().isBlank())
                ? context.securityContext().subject()
                : "SYSTEM";

        if (refMemberId == null || refMemberId <= 0) {
            return Mono.error(new IllegalStateException("Active organization context is required"));
        }

        Long callerUserId = parseLong(callerUserIdStr);

        return validateRequest(request)
                .then(ensureCallerAllowed(callerUserId))
                .then(ensureCredentialsUnique(request))
                .then(Mono.defer(() -> resolveSelectedRole(request.role())))
                .flatMap(selectedRole -> {
                    MemberEntity member = prepareMemberEntity(request, refMemberId, createdBy);
                    return Mono.from(memberRepository.save(member))
                            .flatMap(savedMember -> {
                                Mono<AssignedRole> roleSetupMono = selectedRole.isDefaultSentinel()
                                        ? createDefaultScopedRole(savedMember.getId())
                                        : Mono.just(selectedRole);

                                return roleSetupMono.flatMap(assignedRole -> {
                                    UserInfoEntity newUser = prepareOwnKhataBookUser(
                                            request,
                                            assignedRole,
                                            createdBy
                                    );
                                    return Mono.from(userInfoRepository.save(newUser))
                                            .flatMap(savedUser -> linkMembers(callerUserId, savedUser, savedMember, createdBy)
                                                    .thenReturn(OwnMemberOnboardingUCResponse.builder()
                                                            .id(savedMember.getId())
                                                            .userId(savedUser.getId())
                                                            .userName(savedUser.getUserName())
                                                            .gmail(savedUser.getEmail())
                                                            .organizationName(savedMember.getOrganizationName())
                                                            .ownKhataBookOnly(true)
                                                            .message("KhataBook created and dedicated user onboarded with Own KhataBook-only access")
                                                            .build()));
                                });
                            });
                });
    }

    private Mono<Void> validateRequest(OwnMemberOnboardingUCRequest request) {
        if (request == null) {
            return Mono.error(new IllegalArgumentException("Request payload cannot be empty"));
        }
        if (isBlank(request.organizationName())) {
            return Mono.error(new IllegalArgumentException("Organization Name is required"));
        }
        if (isBlank(request.organizationAddress())) {
            return Mono.error(new IllegalArgumentException("Organization Address is required"));
        }
        if (isBlank(request.userName())) {
            return Mono.error(new IllegalArgumentException("Username is required for KhataBook user"));
        }
        if (isBlank(request.gmail()) || !request.gmail().contains("@")) {
            return Mono.error(new IllegalArgumentException("A valid User Email / Gmail is required"));
        }
        if (isBlank(request.password()) || request.password().trim().length() < 6) {
            return Mono.error(new IllegalArgumentException("Password must be at least 6 characters"));
        }
        return Mono.empty();
    }

    private Mono<Void> ensureCallerAllowed(Long callerUserId) {
        if (callerUserId == null) {
            return Mono.empty();
        }
        return Mono.from(userInfoRepository.findById(callerUserId))
                .flatMap(caller -> {
                    if (Boolean.TRUE.equals(caller.getOwnKhataBookOnly())) {
                        return Mono.error(new IllegalStateException(
                                "Users with Own KhataBook-only access cannot create additional KhataBooks"));
                    }
                    return Mono.empty();
                });
    }

    private Mono<Void> ensureCredentialsUnique(OwnMemberOnboardingUCRequest request) {
        String gmail = request.gmail().trim();
        String userName = request.userName().trim();

        Mono<Boolean> emailTaken = userInfoRepository.findByUserId(gmail)
                .switchIfEmpty(userInfoRepository.findByEmail(gmail))
                .hasElement();

        Mono<Boolean> userNameTaken = userInfoRepository.findByUserName(userName)
                .hasElement();

        return Mono.zip(emailTaken, userNameTaken)
                .flatMap(tuple -> {
                    if (Boolean.TRUE.equals(tuple.getT1())) {
                        return Mono.error(new IllegalArgumentException(
                                "A user with email '" + gmail + "' already exists"));
                    }
                    if (Boolean.TRUE.equals(tuple.getT2())) {
                        return Mono.error(new IllegalArgumentException(
                                "Username '" + userName + "' is already taken"));
                    }
                    return Mono.empty();
                });
    }

    private record AssignedRole(UserRoleEntity role, String permissionIdsJson, boolean isDefaultSentinel) {
        static AssignedRole sentinel() {
            return new AssignedRole(null, "[]", true);
        }
    }

    private Mono<AssignedRole> resolveSelectedRole(String roleParam) {
        if (isBlank(roleParam) || DEFAULT_KHATABOOK_ROLE_SENTINEL.equalsIgnoreCase(roleParam.trim())) {
            return Mono.just(AssignedRole.sentinel());
        }

        int roleId;
        try {
            roleId = Integer.parseInt(roleParam.trim());
        } catch (NumberFormatException ex) {
            return Mono.error(new IllegalArgumentException("Invalid role identifier: " + roleParam));
        }

        return userRoleRepository.findById(roleId)
                .switchIfEmpty(Mono.error(new IllegalArgumentException("Selected role not found")))
                .flatMap(role -> {
                    if (role.getRoleOrder() != null && role.getRoleOrder() <= 1) {
                        return Mono.error(new IllegalArgumentException(
                                "Super Admin role cannot be assigned to an Own KhataBook-only user"));
                    }
                    List<Integer> allowedPermIds = extractFilteredPermissionIds(role.getPermissions());
                    String permJson = allowedPermIds.isEmpty() ? "" : JsonUtils.toJsonString(allowedPermIds);
                    return Mono.just(new AssignedRole(role, permJson, false));
                });
    }

    private List<Integer> extractFilteredPermissionIds(List<UserPermissionEntity> permissions) {
        if (permissions == null || permissions.isEmpty()) {
            return List.of();
        }
        return permissions.stream()
                .filter(Objects::nonNull)
                .filter(p -> p.getId() != null)
                .filter(p -> !OwnKhataBookAccessService.isModuleRestrictedForOwnKhataBookOnly(p.getModule()))
                .filter(p -> p.getPermissions() == null
                        || !OwnKhataBookAccessService.filterPermissionListForOwnKhataBookOnly(p.getPermissions()).isEmpty())
                .map(UserPermissionEntity::getId)
                .toList();
    }

    private Mono<AssignedRole> createDefaultScopedRole(Long savedMemberId) {
        UserRoleEntity role = new UserRoleEntity();
        role.setMemberId(savedMemberId);
        role.setName("Own KhataBook User");
        role.setDescription("Scoped access limited strictly to this Own KhataBook");
        role.setStatus(Status.ACTIVE.name());
        role.setRoleOrder(3);
        role.setPermissions(new ArrayList<>());

        return userRoleRepository.save(role)
                .flatMap(savedRole -> {
                    Map<String, List<String>> byModule = new LinkedHashMap<>();
                    Arrays.stream(Permission.values())
                            .filter(p -> p.getModule() != Module.ORGANIZATION)
                            .filter(p -> !OwnKhataBookAccessService.isPermissionRestrictedForOwnKhataBookOnly(p.getValue()))
                            .forEach(p -> byModule
                                    .computeIfAbsent(p.getModule().getCode(), k -> new ArrayList<>())
                                    .add(p.getValue()));

                    List<UserPermissionEntity> permissionEntities = byModule.entrySet().stream()
                            .map(entry -> {
                                UserPermissionEntity perm = new UserPermissionEntity();
                                perm.setRole(savedRole);
                                perm.setModule(entry.getKey());
                                perm.setPermissions(entry.getValue());
                                return perm;
                            })
                            .toList();

                    return userPermissionRepository.saveAll(permissionEntities)
                            .collectList()
                            .map(savedPerms -> {
                                List<Integer> ids = savedPerms.stream()
                                        .map(UserPermissionEntity::getId)
                                        .filter(Objects::nonNull)
                                        .toList();
                                String permJson = ids.isEmpty() ? "" : JsonUtils.toJsonString(ids);
                                return new AssignedRole(savedRole, permJson, false);
                            });
                });
    }

    private UserInfoEntity prepareOwnKhataBookUser(OwnMemberOnboardingUCRequest request,
                                                   AssignedRole assignedRole,
                                                   String createdBy) {
        String gmail = request.gmail().trim();
        UserInfoEntity user = new UserInfoEntity();
        user.setUserName(request.userName().trim());
        user.setUserId(gmail);
        user.setEmail(gmail);
        user.setPhoneNumber(nonNullTrimmed(request.phoneNumber()));
        user.setPassword(SecurityUtils.hashPassword(request.password().trim()));
        user.setRole(String.valueOf(assignedRole.role().getId()));
        user.setPermission(assignedRole.permissionIdsJson());
        user.setEnable(true);
        user.setOwnKhataBookOnly(true);
        user.setCreatedBy(createdBy);
        user.setUpdatedBy(createdBy);
        return user;
    }

    private Mono<Void> linkMembers(Long callerUserId, UserInfoEntity savedUser, MemberEntity savedMember, String createdBy) {
        // Parent creator link enables parent organization admins to switch into this child KhataBook.
        // Marked with createdBy="SYSTEM" so child-KhataBook users cannot edit or delete the parent owner link.
        Mono<Void> saveCreatorLinkMono = Mono.empty();
        if (callerUserId != null && !Objects.equals(callerUserId, savedUser.getId())) {
            UserInfoEntity creatorRef = new UserInfoEntity();
            creatorRef.setId(callerUserId);

            UserMemberEntity creatorLink = new UserMemberEntity();
            creatorLink.setUser(creatorRef);
            creatorLink.setMember(savedMember);
            creatorLink.setCreatedBy("SYSTEM");
            saveCreatorLinkMono = Mono.from(userMemberRepository.save(creatorLink)).then();
        }

        UserMemberEntity dedicatedUserLink = new UserMemberEntity();
        dedicatedUserLink.setUser(savedUser);
        dedicatedUserLink.setMember(savedMember);
        dedicatedUserLink.setCreatedBy(createdBy);

        return saveCreatorLinkMono
                .then(Mono.from(userMemberRepository.save(dedicatedUserLink)))
                .then();
    }

    private MemberEntity prepareMemberEntity(OwnMemberOnboardingUCRequest request, Long refMemberId, String createdBy) {
        MemberEntity member = new MemberEntity();
        member.setRefMemberId(refMemberId);
        member.setOrganizationName(request.organizationName().trim());
        member.setOrganizationAddress(request.organizationAddress().trim());
        member.setOrganizationType(!isBlank(request.organizationType()) ? request.organizationType().trim() : "Other");
        member.setPanVatNumber(nonNullTrimmed(request.panVatNumber()));
        member.setBranch(nonNullTrimmed(request.branch()));
        member.setOrganizationContactNumber(nonNullTrimmed(request.organizationPhoneNumber()));
        member.setOrganizationEmail(nonNullTrimmed(request.organizationEmail()));
        member.setNotes(nonNullTrimmed(request.notes()));
        member.setCreatedBy(createdBy);
        member.setUpdatedBy(createdBy);
        return member;
    }

    private static boolean isBlank(String val) {
        return val == null || val.isBlank();
    }

    private static String nonNullTrimmed(String val) {
        return val == null ? "" : val.trim();
    }

    private static Long parseLong(String val) {
        if (isBlank(val)) {
            return null;
        }
        try {
            return Long.parseLong(val.trim());
        } catch (NumberFormatException ex) {
            return null;
        }
    }
}
