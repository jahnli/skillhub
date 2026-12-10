package com.iflytek.skillhub.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SkillReviewRequest(
        @NotBlank @Size(max = 2000) String reviewText
) {}
