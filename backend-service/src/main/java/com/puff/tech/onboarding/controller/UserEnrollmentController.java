package com.puff.tech.onboarding.controller;

import com.puff.tech.core.responses.RestResponse;
import com.puff.tech.onboarding.controller.converter.UserEnrollmentConverter;
import com.puff.tech.onboarding.controller.payload.UserRegistrationReqPayload;
import com.puff.tech.onboarding.usecase.flush.FlushTokenUC;
import com.puff.tech.onboarding.usecase.flush.FlushTokenUCRequest;
import com.puff.tech.onboarding.usecase.onbaording.OwnMemberOnboardingUC;
import com.puff.tech.onboarding.usecase.onbaording.OwnMemberOnboardingUCRequest;
import com.puff.tech.onboarding.usecase.onbaording.OwnMemberOnboardingUCResponse;
import com.puff.tech.onboarding.usecase.registration.UserRegistrationUcResponse;
import com.puff.tech.onboarding.usecase.registration.UserRegistrationUseCase;
import com.puff.tech.onboarding.usecase.user.add.AddUserUC;
import com.puff.tech.onboarding.usecase.user.add.AddUserUCRequest;
import com.puff.tech.onboarding.usecase.user.add.AddUserUCResponse;
import com.puff.tech.onboarding.usecase.user.delete.DeleteUserUC;
import com.puff.tech.onboarding.usecase.user.delete.DeleteUserUCRequest;
import com.puff.tech.onboarding.usecase.user.delete.DeleteUserUCResponse;
import com.puff.tech.onboarding.usecase.user.update.UpdateUserUC;
import com.puff.tech.onboarding.usecase.user.update.UpdateUserUCRequest;
import com.puff.tech.onboarding.usecase.user.update.UpdateUserUCResponse;
import com.puff.tech.onboarding.usecase.user.get.GetUserUCRequest;
import com.puff.tech.onboarding.usecase.user.get.GetUserUseCase;
import com.puff.tech.onboarding.usecase.user.get.GetUserUCResponse;
import com.puff.tech.onboarding.usecase.userlogin.LoginUserUseCase;
import com.puff.tech.onboarding.usecase.userlogin.LoginUserUseCaseRequest;
import com.puff.tech.onboarding.usecase.userlogin.LoginUserUseCaseResponse;
import com.puff.tech.onboarding.usecase.userlogout.LogoutUserUseCase;
import com.puff.tech.onboarding.usecase.userlogout.LogoutUserUseCaseRequest;
import com.puff.tech.onboarding.usecase.userlogout.LogoutUserUseCaseResponse;
import com.puff.tech.security.Secured;
import com.puff.tech.usermanagement.enums.Permission;
import io.micronaut.core.annotation.Nullable;
import io.micronaut.http.annotation.*;
import jakarta.inject.Inject;
import reactor.core.publisher.Mono;

import java.util.List;

@Controller("/user")
public class UserEnrollmentController {

    private final UserRegistrationUseCase userRegistrationUseCase;
    private final LoginUserUseCase loginUserUseCase;
    private final LogoutUserUseCase logoutUserUseCase;
    private final GetUserUseCase getUserUseCase;
    private final FlushTokenUC flushTokenUC;
    private final OwnMemberOnboardingUC ownMemberOnboardingUC;
    private final AddUserUC addUserUC;
    private final UpdateUserUC updateUserUC;
    private final DeleteUserUC deleteUserUC;

    @Inject
    UserEnrollmentController(UserRegistrationUseCase userRegistrationUseCases,
                             LoginUserUseCase loginUserUseCase,
                             LogoutUserUseCase logoutUserUseCase,
                             GetUserUseCase getUserUseCase,
                             FlushTokenUC flushTokenUC,
                             OwnMemberOnboardingUC ownMemberOnboardingUC,
                             AddUserUC addUserUC,
                             UpdateUserUC updateUserUC,
                             DeleteUserUC deleteUserUC) {
        this.userRegistrationUseCase = userRegistrationUseCases;
        this.loginUserUseCase = loginUserUseCase;
        this.logoutUserUseCase = logoutUserUseCase;
        this.getUserUseCase = getUserUseCase;
        this.flushTokenUC = flushTokenUC;
        this.ownMemberOnboardingUC = ownMemberOnboardingUC;
        this.addUserUC = addUserUC;
        this.updateUserUC = updateUserUC;
        this.deleteUserUC = deleteUserUC;
    }

    @Secured(permissions = {Permission.USER_CREATE})
    @Post("/add")
    public Mono<RestResponse<AddUserUCResponse>> addUser(@Body AddUserUCRequest payload) {
        return addUserUC.execute(payload)
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Error on Controller:: " + err.getLocalizedMessage())));
    }

    @Secured(permissions = {Permission.USER_CREATE})
    @Post("/create")
    public Mono<RestResponse<AddUserUCResponse>> createUser(@Body AddUserUCRequest payload) {
        return addUserUC.execute(payload)
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Error on Controller:: " + err.getLocalizedMessage())));
    }

    @Post("/register")
    public Mono<RestResponse<UserRegistrationUcResponse>> register(@Body UserRegistrationReqPayload payload) {
        return userRegistrationUseCase.execute(UserEnrollmentConverter.toUcRequest(payload, true))
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Error on Controller:: " + err.getLocalizedMessage())));
    }

    @Secured(permissions = {Permission.OWN_KHATA_BOOK_ONBOARDING})
    @Post("/member-onboarding")
    public Mono<RestResponse<OwnMemberOnboardingUCResponse>> onboarding(@Body OwnMemberOnboardingUCRequest payload) {
        return ownMemberOnboardingUC.execute(payload)
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Error on Controller:: " + err.getLocalizedMessage())));
    }

    @Secured(permissions = {Permission.USER_FIND_ALL})
    @Get("list")
    public Mono<RestResponse<List<GetUserUCResponse>>> getUsers() {
        return getUserUseCase.execute(new GetUserUCRequest())
                .collectList()
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Unexpected happened:: " + err.getLocalizedMessage())));
    }

    @Secured(permissions = {Permission.USER_UPDATE})
    @Put("/{id}")
    public Mono<RestResponse<UpdateUserUCResponse>> updateUser(
            @PathVariable Long id,
            @Body UpdateUserUCRequest request
    ) {
        UpdateUserUCRequest mergedRequest = UpdateUserUCRequest.builder()
                .id(id)
                .userName(request.userName())
                .email(request.email())
                .phoneNumber(request.phoneNumber())
                .role(request.role())
                .enable(request.enable())
                .password(request.password())
                .build();
        return updateUserUC.execute(mergedRequest)
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error(
                        err.getMessage() != null ? err.getMessage() : "Failed to update user"
                )));
    }

    @Secured(permissions = {Permission.USER_DELETE})
    @Delete("/{id}")
    public Mono<RestResponse<DeleteUserUCResponse>> deleteUser(@PathVariable Long id) {
        return deleteUserUC.execute(new DeleteUserUCRequest(id))
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error(
                        err.getMessage() != null ? err.getMessage() : "Failed to delete user"
                )));
    }

    @Post("login")
    public Mono<RestResponse<LoginUserUseCaseResponse>> login(@Body LoginUserUseCaseRequest request) {
        return loginUserUseCase.execute(request)
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Unexpected happened:: " + err.getLocalizedMessage())));
    }

    @Secured()
    @Post("/logout")
    public Mono<RestResponse<LogoutUserUseCaseResponse>> logout() {
        return logoutUserUseCase.execute(new LogoutUserUseCaseRequest())
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Unexpected happened:: " + err.getLocalizedMessage())));
    }

    @Secured(permissions = {Permission.OWN_KHATA_BOOK_SWITCH})
    @Get("flush-token")
    public Mono<RestResponse<LoginUserUseCaseResponse>> flushToken(@QueryValue("memberId") Long memberId,
                                                                   @QueryValue("refMemberId") Long refMemberId) {
        return flushTokenUC.execute(new FlushTokenUCRequest(memberId, refMemberId))
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Unexpected happened:: " + err.getLocalizedMessage())));
    }
}
