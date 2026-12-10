package com.iflytek.skillhub.domain.social;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

public interface SkillLikeRepository {
    int insertIfAbsent(Long skillId, String userId);
    int deleteForUser(Long skillId, String userId);
    boolean existsBySkillIdAndUserId(Long skillId, String userId);
    Page<SkillLike> findBySkillIdOrderByCreatedAtDescIdDesc(Long skillId, Pageable pageable);
}
