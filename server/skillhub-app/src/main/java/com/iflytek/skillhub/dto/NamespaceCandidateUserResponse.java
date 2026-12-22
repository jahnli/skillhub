package com.iflytek.skillhub.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.iflytek.skillhub.domain.user.UserAccount;

public record NamespaceCandidateUserResponse(
        String userId,
        String displayName,
        String email,
        String status,
        @JsonInclude(JsonInclude.Include.NON_NULL) String feishuOpenId
) {
    public static NamespaceCandidateUserResponse from(UserAccount user) {
        return new NamespaceCandidateUserResponse(
                user.getId(),
                user.getDisplayName(),
                user.getEmail(),
                user.getStatus().name(),
                AvatarContact.feishuOpenId(user.getCasdoorProfile())
        );
    }
}
