package com.puff.tech.onboarding.usecase.member.status;

import com.puff.tech.core.usecases.MonoUC;
import com.puff.tech.onboarding.repository.UserInfoEntity;
import com.puff.tech.onboarding.repository.UserInfoRepository;
import com.puff.tech.onboarding.repository.UserMemberRepository;
import com.puff.tech.security.UseCaseContext;
import com.puff.tech.security.UserSecurityContext;
import jakarta.inject.Singleton;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import reactor.core.publisher.Mono;

import java.util.Optional;

@Singleton
public class PatchOrganizationStatusUC implements MonoUC<PatchOrganizationStatusUCRequest, PatchOrganizationStatusUCResponse> {

    private static final Logger LOG = LoggerFactory.getLogger(PatchOrganizationStatusUC.class);
    private final UserInfoRepository userInfoRepository;
    private final UserMemberRepository userMemberRepository;

    public PatchOrganizationStatusUC(UserInfoRepository userInfoRepository,
                                       UserMemberRepository userMemberRepository) {
        this.userInfoRepository = userInfoRepository;
        this.userMemberRepository = userMemberRepository;
    }

    @Override
    public Mono<PatchOrganizationStatusUCResponse> execute(PatchOrganizationStatusUCRequest request, UseCaseContext context) {
        if (request == null || request.memberId() == null) {
            return Mono.error(new IllegalArgumentException("Organization ID is required"));
        }

        String updatedBy = Optional.ofNullable(context)
                .map(UseCaseContext::securityContext)
                .map(UserSecurityContext::subject)
                .filter(subject -> !subject.isBlank())
                .orElse("Admin");

        Mono<UserInfoEntity> userMono = (request.userId() != null)
                ? Mono.from(userInfoRepository.findById(request.userId()))
                : userMemberRepository.findByMemberId(request.memberId())
                        .next()
                        .flatMap(um -> {
                            if (um.getUser() != null && um.getUser().getId() != null) {
                                return Mono.from(userInfoRepository.findById(um.getUser().getId()));
                            }
                            return Mono.empty();
                        });

        return userMono
                .switchIfEmpty(Mono.error(new IllegalStateException("No primary user found for organization ID: " + request.memberId())))
                .flatMap(user -> {
                    boolean nextActive = request.isActive() != null
                            ? request.isActive()
                            : !Boolean.TRUE.equals(user.getEnable());
                    user.setEnable(nextActive);
                    user.setUpdatedBy(updatedBy);
                    return Mono.from(userInfoRepository.update(user))
                            .map(savedUser -> PatchOrganizationStatusUCResponse.builder()
                                    .memberId(request.memberId())
                                    .userId(savedUser.getId())
                                    .isActive(Boolean.TRUE.equals(savedUser.getEnable()))
                                    .status(Boolean.TRUE.equals(savedUser.getEnable()) ? "ACTIVE" : "INACTIVE")
                                    .message(Boolean.TRUE.equals(savedUser.getEnable())
                                            ? "Organization activated successfully"
                                            : "Organization deactivated successfully")
                                    .build());
                })
                .doOnError(err -> LOG.error("Failed to patch status for organization {}: ", request.memberId(), err))
                .onErrorResume(Mono::error);
    }
}
