package com.iflytek.skillhub.dto;

import java.time.Instant;
import com.fasterxml.jackson.annotation.JsonInclude;

/** Public identity plus the existing skill-directory projection for authenticated viewers only. */
public record SkillLikeUserResponse(Long id, String displayName, String avatarUrl, Instant likedAt,
        @JsonInclude(JsonInclude.Include.NON_NULL) SkillPublisherProfileResponse profile) {}
