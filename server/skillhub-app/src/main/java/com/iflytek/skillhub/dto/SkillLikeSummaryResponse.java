package com.iflytek.skillhub.dto;

import java.util.List;

public record SkillLikeSummaryResponse(long total, boolean liked, List<SkillLikeUserResponse> recentUsers) {}
