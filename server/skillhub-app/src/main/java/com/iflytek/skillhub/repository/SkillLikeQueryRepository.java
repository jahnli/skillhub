package com.iflytek.skillhub.repository;

import com.iflytek.skillhub.dto.SkillLikeUserResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface SkillLikeQueryRepository {
    Page<SkillLikeUserResponse> list(Long skillId, Pageable pageable, String viewerId);
}
