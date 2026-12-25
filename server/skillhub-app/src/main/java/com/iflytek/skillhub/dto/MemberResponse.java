package com.iflytek.skillhub.dto;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.iflytek.skillhub.domain.namespace.NamespaceMember;
import com.iflytek.skillhub.domain.namespace.NamespaceRole;
import com.iflytek.skillhub.domain.user.UserAccount;
import io.swagger.v3.oas.annotations.media.Schema;

import java.time.Instant;
import java.util.List;
import java.util.Set;

public record MemberResponse(
        Long id,
        Long namespaceId,
        String userId,
        String displayName,
        String email,
        @Schema(nullable = true) String avatarUrl,
        NamespaceRole role,
        boolean teamAutoPublicationGranted,
        Instant createdAt,
        Instant updatedAt,
        @JsonInclude(JsonInclude.Include.NON_NULL)
        MemberProfileCard card
) {
    public static MemberResponse from(NamespaceMember member) {
        return from(member, null, null);
    }

    public record MemberProfileCard(String department, String jobLevel,
                                    @JsonInclude(JsonInclude.Include.NON_NULL) String hireDate,
                                    List<String> platformRoles, AdminUserProfileResponse profile) {
        public static MemberProfileCard from(UserAccount account, List<String> roles, Set<String> viewerRoles) {
            return new MemberProfileCard(account.getDepartment(), account.getJobLevel(),
                    viewerRoles.contains("SUPER_ADMIN") ? account.getHireDate() : null,
                    roles, AdminUserProfileResponse.from(account, viewerRoles));
        }
    }

    public static MemberResponse from(NamespaceMember member, UserAccount user) {
        return from(member, user, null);
    }

    public static MemberResponse from(NamespaceMember member, UserAccount user, MemberProfileCard card) {
        return new MemberResponse(
                member.getId(),
                member.getNamespaceId(),
                member.getUserId(),
                user != null ? user.getDisplayName() : null,
                user != null ? user.getEmail() : null,
                user != null ? user.getAvatarUrl() : null,
                member.getRole(),
                member.isTeamAutoPublicationGranted(),
                member.getCreatedAt(),
                member.getUpdatedAt(),
                card
        );
    }
}
