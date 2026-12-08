package com.iflytek.skillhub.dto;

import io.swagger.v3.oas.annotations.media.Schema;

public record SkillPublicationVersionPreviewResponse(
        @Schema(description = "Estimated platform version; not reserved and recalculated on submission") String version
) {}
