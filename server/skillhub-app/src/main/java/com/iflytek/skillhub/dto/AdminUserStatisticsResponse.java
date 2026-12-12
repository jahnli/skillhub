package com.iflytek.skillhub.dto;

import io.swagger.v3.oas.annotations.media.Schema;
import java.time.Instant;

/** Management statistics: current asset ownership and personal submission history are separate scopes. */
public record AdminUserStatisticsResponse(
        @Schema(description = "Currently owned skills with at least one PUBLISHED version, counted once per skill.")
        long publishedSkillCount,
        @Schema(description = "Current likes received by currently owned skills; distinct from bookmarks.")
        long receivedLikeCount,
        @Schema(description = "Cumulative recorded download count of currently owned skills, not unique users or executions.")
        long downloadCount,
        @Schema(description = "Most recent non-null publishedAt among surviving Skill versions created by this user, including subsequently yanked versions.", nullable = true)
        Instant lastPublishedAt,
        @Schema(description = "Current bookmarks received by currently owned skills.")
        long receivedStarCount,
        @Schema(description = "Current subscriptions to currently owned skills.")
        long receivedSubscriptionCount,
        @Schema(description = "Surviving Skill versions created by this user in the rolling last 30 days, all statuses, including drafts. Does not count edits or suite versions.")
        long recentVersionCount,
        @Schema(description = "Surviving suites created by this user. Suites are namespace-owned.")
        long createdSuiteCount,
        @Schema(description = "PENDING review tasks plus PENDING promotion requests submitted by this user, including Skill, metadata and suite reviews.")
        long pendingReviewCount
) {
    public static final AdminUserStatisticsResponse EMPTY =
            new AdminUserStatisticsResponse(0, 0, 0, null, 0, 0, 0, 0, 0);
}
