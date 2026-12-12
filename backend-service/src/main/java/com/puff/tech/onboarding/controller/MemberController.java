package com.puff.tech.onboarding.controller;

import com.puff.tech.core.responses.RestResponse;
import com.puff.tech.onboarding.controller.converter.UserEnrollmentConverter;
import com.puff.tech.onboarding.controller.payload.UserRegistrationReqPayload;
import com.puff.tech.onboarding.usecase.getallorganization.GetAllOrganizationUC;
import com.puff.tech.onboarding.usecase.getallorganization.GetAllOrganizationUCRequest;
import com.puff.tech.onboarding.usecase.getallorganization.GetAllOrganizationUCResponse;
import com.puff.tech.onboarding.usecase.member.get.GetSelectedMemberUC;
import com.puff.tech.onboarding.usecase.member.get.GetSelectedMemberUCRequest;
import com.puff.tech.onboarding.usecase.member.get.GetSelectedMemberUCResponse;
import com.puff.tech.onboarding.usecase.member.getall.GetUserWiseAllMemberUC;
import com.puff.tech.onboarding.usecase.member.getall.GetUserWiseAllMemberUCRequest;
import com.puff.tech.onboarding.usecase.member.getall.GetUserWiseAllMemberUCResponse;
import com.puff.tech.onboarding.usecase.registration.UserRegistrationUcResponse;
import com.puff.tech.onboarding.usecase.registration.UserRegistrationUseCase;
import com.puff.tech.security.Secured;
import com.puff.tech.usermanagement.enums.Permission;
import io.micronaut.http.annotation.Body;
import io.micronaut.http.annotation.Controller;
import io.micronaut.http.annotation.Delete;
import io.micronaut.http.annotation.Get;
import io.micronaut.http.annotation.Patch;
import io.micronaut.http.annotation.PathVariable;
import io.micronaut.http.annotation.Post;
import io.micronaut.http.annotation.Put;
import reactor.core.publisher.Mono;

import java.util.List;

import com.puff.tech.onboarding.usecase.member.approve.ApproveOrganizationUC;
import com.puff.tech.onboarding.usecase.member.approve.ApproveOrganizationUCRequest;
import com.puff.tech.onboarding.usecase.member.approve.ApproveOrganizationUCResponse;
import com.puff.tech.onboarding.usecase.member.status.PatchOrganizationStatusUC;
import com.puff.tech.onboarding.usecase.member.status.PatchOrganizationStatusUCRequest;
import com.puff.tech.onboarding.usecase.member.status.PatchOrganizationStatusUCResponse;
import com.puff.tech.onboarding.usecase.member.update.UpdateOrganizationUC;
import com.puff.tech.onboarding.usecase.member.update.UpdateOrganizationUCRequest;
import com.puff.tech.onboarding.usecase.member.update.UpdateOrganizationUCResponse;
import com.puff.tech.onboarding.usecase.member.updateselected.UpdateSelectedMemberUC;
import com.puff.tech.onboarding.usecase.member.updateselected.UpdateSelectedMemberUCRequest;
import com.puff.tech.onboarding.usecase.member.updateown.UpdateOwnKhataBookUC;
import com.puff.tech.onboarding.usecase.member.updateown.UpdateOwnKhataBookUCRequest;
import com.puff.tech.onboarding.usecase.member.delete.DeleteOrganizationUC;
import com.puff.tech.onboarding.usecase.member.delete.DeleteOrganizationUCRequest;
import com.puff.tech.onboarding.usecase.member.delete.DeleteOrganizationUCResponse;
import com.puff.tech.onboarding.usecase.member.deleteown.DeleteOwnKhataBookUC;
import com.puff.tech.onboarding.usecase.member.deleteown.DeleteOwnKhataBookUCRequest;
import com.puff.tech.onboarding.usecase.member.deleteown.DeleteOwnKhataBookUCResponse;

@Controller("member")
public class MemberController {

    private final GetSelectedMemberUC getSelectedMemberUC;
    private final GetUserWiseAllMemberUC getUserWiseAllMemberUC;
    private final UserRegistrationUseCase userRegistrationUseCase;
    private final GetAllOrganizationUC getAllOrganizationUC;
    private final ApproveOrganizationUC approveOrganizationUC;
    private final UpdateOrganizationUC updateOrganizationUC;
    private final PatchOrganizationStatusUC patchOrganizationStatusUC;
    private final UpdateSelectedMemberUC updateSelectedMemberUC;
    private final UpdateOwnKhataBookUC updateOwnKhataBookUC;
    private final DeleteOwnKhataBookUC deleteOwnKhataBookUC;
    private final DeleteOrganizationUC deleteOrganizationUC;

    public MemberController(GetSelectedMemberUC getSelectedMemberUC,
                            GetUserWiseAllMemberUC getUserWiseAllMemberUC,
                            UserRegistrationUseCase userRegistrationUseCase,
                            GetAllOrganizationUC getAllOrganizationUC,
                            ApproveOrganizationUC approveOrganizationUC,
                            UpdateOrganizationUC updateOrganizationUC,
                            PatchOrganizationStatusUC patchOrganizationStatusUC,
                            UpdateSelectedMemberUC updateSelectedMemberUC,
                            UpdateOwnKhataBookUC updateOwnKhataBookUC,
                            DeleteOwnKhataBookUC deleteOwnKhataBookUC,
                            DeleteOrganizationUC deleteOrganizationUC) {
        this.updateSelectedMemberUC = updateSelectedMemberUC;
        this.updateOwnKhataBookUC = updateOwnKhataBookUC;
        this.deleteOwnKhataBookUC = deleteOwnKhataBookUC;
        this.deleteOrganizationUC = deleteOrganizationUC;
        this.getSelectedMemberUC = getSelectedMemberUC;
        this.getUserWiseAllMemberUC = getUserWiseAllMemberUC;
        this.userRegistrationUseCase = userRegistrationUseCase;
        this.getAllOrganizationUC = getAllOrganizationUC;
        this.approveOrganizationUC = approveOrganizationUC;
        this.updateOrganizationUC = updateOrganizationUC;
        this.patchOrganizationStatusUC = patchOrganizationStatusUC;
    }

    @Secured(permissions = {Permission.ORGANIZATION_REGISTRATION})
    @Post("/organization-register")
    public Mono<RestResponse<UserRegistrationUcResponse>> register(@Body UserRegistrationReqPayload payload) {
        return userRegistrationUseCase.execute(UserEnrollmentConverter.toUcRequest(payload, false))
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Error on Controller:: " + err.getLocalizedMessage())));
    }

    @Secured(permissions = {Permission.ORGANIZATION_List})
    @Get("organization-list")
    public Mono<RestResponse<List<GetAllOrganizationUCResponse>>> getAllOrganization() {
        return getAllOrganizationUC.execute(new GetAllOrganizationUCRequest())
                .collectList()
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Unexpected happened:: " + err.getLocalizedMessage())));
    }

    @Secured(permissions = {Permission.OWN_KHATA_BOOK_SELECTED})
    @Get("selected-member")
    public Mono<RestResponse<GetSelectedMemberUCResponse>> selectedMember() {
        return getSelectedMemberUC.execute(new GetSelectedMemberUCRequest())
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Unexpected happened:: " + err.getLocalizedMessage())));
    }

    /**
     * Business Setting: edit the profile of the organization selected in the caller's token.
     * Scoped to the token's memberId; does not change role or activation status.
     */
    @Secured(permissions = {Permission.OWN_KHATA_BOOK_UPDATE, Permission.ORGANIZATION_ACTIVE, Permission.ORGANIZATION_REGISTRATION})
    @Put("selected-member")
    public Mono<RestResponse<GetSelectedMemberUCResponse>> updateSelectedMember(@Body UpdateSelectedMemberUCRequest request) {
        return updateSelectedMemberUC.execute(request)
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error(err.getLocalizedMessage())));
    }

    @Secured(permissions = {Permission.OWN_KHATA_BOOK_ALL_MEMBER})
    @Get("user-all-member")
    public Mono<RestResponse<List<GetUserWiseAllMemberUCResponse>>> getAllMember(){
        return getUserWiseAllMemberUC.execute(new GetUserWiseAllMemberUCRequest())
                .collectList()
                .map(RestResponse::success)
                .onErrorResume(err->Mono.error(new Throwable("Unexpected happened on controller:: " +err.getLocalizedMessage())));
    }

    @Secured(permissions = {Permission.OWN_KHATA_BOOK_UPDATE})
    @Put("own-khatabook/{id}")
    public Mono<RestResponse<GetUserWiseAllMemberUCResponse>> updateOwnKhataBook(
            @PathVariable Long id,
            @Body UpdateOwnKhataBookUCRequest request
    ) {
        UpdateOwnKhataBookUCRequest mergedRequest = UpdateOwnKhataBookUCRequest.builder()
                .id(id)
                .organizationName(request != null ? request.organizationName() : null)
                .organizationContactNumber(request != null ? request.organizationContactNumber() : null)
                .organizationEmail(request != null ? request.organizationEmail() : null)
                .panVatNumber(request != null ? request.panVatNumber() : null)
                .branch(request != null ? request.branch() : null)
                .organizationType(request != null ? request.organizationType() : null)
                .organizationAddress(request != null ? request.organizationAddress() : null)
                .notes(request != null ? request.notes() : null)
                .build();
        return updateOwnKhataBookUC.execute(mergedRequest)
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error(
                        err.getMessage() != null ? err.getMessage() : "Failed to update Own KhataBook"
                )));
    }

    @Secured(permissions = {Permission.OWN_KHATA_BOOK_DELETE})
    @Delete("own-khatabook/{id}")
    public Mono<RestResponse<DeleteOwnKhataBookUCResponse>> deleteOwnKhataBook(@PathVariable Long id) {
        return deleteOwnKhataBookUC.execute(new DeleteOwnKhataBookUCRequest(id))
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error(
                        err.getMessage() != null ? err.getMessage() : "Failed to delete Own KhataBook"
                )));
    }

    @Secured(permissions = {Permission.ORGANIZATION_ACTIVE, Permission.ORGANIZATION_REGISTRATION})
    @Post("/approve")
    public Mono<RestResponse<ApproveOrganizationUCResponse>> approveOrganization(@Body ApproveOrganizationUCRequest request) {
        return approveOrganizationUC.execute(request)
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Failed to approve organization: " + err.getLocalizedMessage())));
    }

    @Secured(permissions = {Permission.ORGANIZATION_ACTIVE, Permission.ORGANIZATION_ROLE_CHANGE, Permission.ORGANIZATION_REGISTRATION})
    @Put("/{id}")
    public Mono<RestResponse<UpdateOrganizationUCResponse>> updateOrganization(
            @PathVariable Long id,
            @Body UpdateOrganizationUCRequest request
    ) {
        UpdateOrganizationUCRequest mergedRequest = UpdateOrganizationUCRequest.builder()
                .id(id)
                .organizationName(request.organizationName())
                .panVatNumber(request.panVatNumber())
                .organizationType(request.organizationType())
                .branch(request.branch())
                .organizationAddress(request.organizationAddress())
                .organizationEmail(request.organizationEmail())
                .organizationContactNumber(request.organizationContactNumber())
                .notes(request.notes())
                .userId(request.userId())
                .roleId(request.roleId())
                .isActive(request.isActive())
                .build();
        return updateOrganizationUC.execute(mergedRequest)
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Failed to update organization: " + err.getLocalizedMessage())));
    }

    @Secured(permissions = {Permission.ORGANIZATION_ACTIVE, Permission.ORGANIZATION_REGISTRATION})
    @Patch("/{id}/status")
    public Mono<RestResponse<PatchOrganizationStatusUCResponse>> patchOrganizationStatus(
            @PathVariable Long id,
            @Body PatchOrganizationStatusUCRequest request
    ) {
        PatchOrganizationStatusUCRequest mergedRequest = PatchOrganizationStatusUCRequest.builder()
                .memberId(id)
                .userId(request != null ? request.userId() : null)
                .isActive(request != null ? request.isActive() : null)
                .build();
        return patchOrganizationStatusUC.execute(mergedRequest)
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error("Failed to update organization status: " + err.getLocalizedMessage())));
    }

    @Secured(permissions = {Permission.ORGANIZATION_DELETE, Permission.ORGANIZATION_ACTIVE, Permission.ORGANIZATION_REGISTRATION})
    @Delete("/{id}")
    public Mono<RestResponse<DeleteOrganizationUCResponse>> deleteOrganization(@PathVariable Long id) {
        return deleteOrganizationUC.execute(new DeleteOrganizationUCRequest(id))
                .map(RestResponse::success)
                .onErrorResume(err -> Mono.just(RestResponse.error(
                        err.getMessage() != null ? err.getMessage() : "Failed to delete organization"
                )));
    }
}
