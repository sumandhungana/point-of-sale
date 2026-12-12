package com.puff.tech.covertor;

import com.puff.tech.onboarding.repository.UserInfoEntity;
import com.puff.tech.onboarding.service.UserAccountAccessService;
import com.puff.tech.onboarding.usecase.user.get.GetUserUCResponse;

public class UserConvertor {
    private UserConvertor(){}

    public static GetUserUCResponse toGetUsers(UserInfoEntity user){
        return toGetUsers(user, null, null);
    }

    public static GetUserUCResponse toGetUsers(UserInfoEntity user, Long memberId){
        return toGetUsers(user, memberId, null);
    }

    public static GetUserUCResponse toGetUsers(
            UserInfoEntity user,
            Long memberId,
            UserAccountAccessService.AccessEvaluation access
    ){
        if (user == null) {
            return null;
        }
        boolean isMainUser = access != null && access.mainUser();
        boolean isEditable = access == null || access.editable();
        boolean isDeletable = access == null || access.deletable();
        String lockReason = access != null ? access.lockReason() : null;

        return GetUserUCResponse.builder()
                .userId(user.getId())
                .userName(user.getUserName())
                .email(user.getEmail())
                .phoneNumber(user.getPhoneNumber())
                .role(user.getRole())
                .isActive(user.getEnable() != null && user.getEnable())
                .ownKhataBookOnly(Boolean.TRUE.equals(user.getOwnKhataBookOnly()))
                .memberId(memberId)
                .mainUser(isMainUser)
                .editable(isEditable)
                .deletable(isDeletable)
                .lockReason(lockReason)
                .createdAt(user.getCreatedAt())
                .createdBy(user.getCreatedBy())
                .updatedAt(user.getUpdatedAt())
                .updatedBy(user.getUpdatedBy())
                .build();
    }
}
