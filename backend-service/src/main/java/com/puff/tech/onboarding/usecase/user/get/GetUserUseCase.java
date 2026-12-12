package com.puff.tech.onboarding.usecase.user.get;

import com.puff.tech.core.usecases.FluxUC;
import com.puff.tech.covertor.UserConvertor;
import com.puff.tech.onboarding.repository.UserMemberEntity;
import com.puff.tech.onboarding.repository.UserMemberRepository;
import com.puff.tech.onboarding.service.UserAccountAccessService;
import com.puff.tech.recyclebin.enums.RecycleBinEntityType;
import com.puff.tech.recyclebin.repository.RecycleBinEntity;
import com.puff.tech.recyclebin.repository.RecycleBinRepository;
import com.puff.tech.security.UseCaseContext;
import jakarta.inject.Singleton;
import reactor.core.publisher.Flux;
import reactor.core.publisher.Mono;

import java.util.Objects;
import java.util.stream.Collectors;

@Singleton
public class GetUserUseCase implements FluxUC<GetUserUCRequest, GetUserUCResponse> {

    private final UserMemberRepository userMemberRepository;
    private final RecycleBinRepository recycleBinRepository;
    private final UserAccountAccessService userAccountAccessService;

    public GetUserUseCase(UserMemberRepository userMemberRepository,
                          RecycleBinRepository recycleBinRepository,
                          UserAccountAccessService userAccountAccessService) {
        this.userMemberRepository = userMemberRepository;
        this.recycleBinRepository = recycleBinRepository;
        this.userAccountAccessService = userAccountAccessService;
    }

    @Override
    public Flux<GetUserUCResponse> execute(GetUserUCRequest request, UseCaseContext context) {
        Long memberId = context.securityContext().memberId();
        Long currentUserId = UserAccountAccessService.parseUserId(context.securityContext().userId());

        if (memberId == null) {
            return Flux.error(new IllegalArgumentException("Member ID is required to fetch users"));
        }

        return Mono.zip(
                        recycleBinRepository.findByEntityTypeAndRestoredFalse(RecycleBinEntityType.USER)
                                .map(RecycleBinEntity::getEntityId)
                                .collect(Collectors.toSet()),
                        userMemberRepository.findByMemberId(memberId).collectList()
                )
                .flatMapMany(tuple -> {
                    var deletedUserIds = tuple.getT1();
                    var orgLinks = tuple.getT2();
                    Long earliestLinkId = UserAccountAccessService.findEarliestLinkId(orgLinks);

                    return Flux.fromIterable(orgLinks)
                            .filter(userMember -> userMember.getUser() != null
                                    && userMember.getUser().getId() != null
                                    && !deletedUserIds.contains(userMember.getUser().getId()))
                            .map(userMember -> {
                                UserAccountAccessService.AccessEvaluation access =
                                        userAccountAccessService.evaluate(userMember, earliestLinkId, currentUserId);
                                return UserConvertor.toGetUsers(userMember.getUser(), memberId, access);
                            })
                            .filter(Objects::nonNull);
                })
                .onErrorResume(err -> Flux.error(
                        new Throwable("Cannot fetch user: " + err.getMessage(), err)
                ));
    }
}
