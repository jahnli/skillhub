package com.iflytek.skillhub.dto;

import java.time.Instant;
import java.util.List;

public record AdminUserSummaryResponse(
        String id,
        String username,
        String avatarUrl,
        String email,
        String status,
        List<String> platformRoles,
        Instant createdAt,
        Instant updatedAt,
        String department,
        String jobLevel,
        String hireDate,
        AdminUserProfileResponse profile,
        @io.swagger.v3.oas.annotations.media.Schema(description = "Number of currently owned skills across all statuses and visibilities; excludes namespace-owned skills and counts each skill once.")
        long skillCount,
        AdminUserStatisticsResponse statistics
) {
}
