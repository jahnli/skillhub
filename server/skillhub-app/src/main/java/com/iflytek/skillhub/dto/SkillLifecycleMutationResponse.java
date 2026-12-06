package com.iflytek.skillhub.dto;

public record SkillLifecycleMutationResponse(
        Long skillId,
        Long versionId,
        String action,
        String status,
        String version
) {
    public SkillLifecycleMutationResponse(Long skillId, Long versionId, String action, String status) {
        this(skillId, versionId, action, status, null);
    }
}
