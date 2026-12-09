package com.iflytek.skillhub.dto;

import io.swagger.v3.oas.annotations.media.Schema;

public record SkillPublicationVersionPreviewResponse(
        @Schema(description = "Current platform version used as the publication base; absent for the first publication") String currentVersion,
        @Schema(description = "Estimated platform version; not reserved and recalculated on submission") String version
) {}
