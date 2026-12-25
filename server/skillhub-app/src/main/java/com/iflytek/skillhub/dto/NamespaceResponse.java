package com.iflytek.skillhub.dto;

import com.iflytek.skillhub.domain.namespace.Namespace;
import com.iflytek.skillhub.domain.namespace.NamespaceStatus;
import com.iflytek.skillhub.domain.namespace.NamespaceType;
import com.iflytek.skillhub.domain.skill.SkillVisibility;

import java.time.Instant;
import java.util.List;

public record NamespaceResponse(
        Long id,
        String slug,
        String displayName,
        NamespaceStatus status,
        String description,
        List<SkillVisibility> uploadVisibilities,
        NamespaceType type,
        String avatarUrl,
        String createdBy,
        Instant createdAt,
        Instant updatedAt
) {
    public static NamespaceResponse from(Namespace namespace) {
        return new NamespaceResponse(
                namespace.getId(),
                namespace.getSlug(),
                namespace.getDisplayName(),
                namespace.getStatus(),
                namespace.getDescription(),
                namespace.getUploadVisibilities(),
                namespace.getType(),
                namespace.getAvatarUrl(),
                namespace.getCreatedBy(),
                namespace.getCreatedAt(),
                namespace.getUpdatedAt()
        );
    }
}
