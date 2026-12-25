package com.iflytek.skillhub.dto.handover;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record SkillOwnershipTransferRequest(
        @NotBlank @Size(max = 128) String toUserId,
        @Size(max = 4000) String reason) {
}
