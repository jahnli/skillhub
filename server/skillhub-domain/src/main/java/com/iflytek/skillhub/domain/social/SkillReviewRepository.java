package com.iflytek.skillhub.domain.social;

import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

/**
 * Domain repository contract for per-user text reviews on one skill.
 */
public interface SkillReviewRepository {
    SkillReview save(SkillReview review);
    void flush();
    Optional<SkillReview> findById(Long id);
    Optional<SkillReview> findBySkillIdAndUserId(Long skillId, String userId);
    Page<SkillReview> findVisibleReviewsBySkillId(Long skillId, Pageable pageable);
    Page<SkillReview> findReviewsBySkillId(Long skillId, Pageable pageable);
    void deleteBySkillId(Long skillId);
}
