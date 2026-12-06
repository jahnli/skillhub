package com.iflytek.skillhub.dto;

import com.iflytek.skillhub.domain.skill.metadata.SkillVersionBump;
import io.swagger.v3.oas.annotations.media.Schema;

public record SkillVersionRereleaseRequest(
        @Schema(description = "Deprecated: versions are allocated by the registry", deprecated = true)
        String targetVersion,
        boolean confirmWarnings,
        @Schema(description = "Compatibility change; defaults to PATCH") SkillVersionBump versionBump
) {
    public SkillVersionRereleaseRequest {
        if (versionBump == null) versionBump = SkillVersionBump.PATCH;
    }

    public SkillVersionRereleaseRequest(String targetVersion, boolean confirmWarnings) {
        this(targetVersion, confirmWarnings, SkillVersionBump.PATCH);
    }
}
