package com.iflytek.skillhub.infra.jpa;

import com.iflytek.skillhub.domain.social.SkillReview;
import com.iflytek.skillhub.domain.social.SkillReviewRepository;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import java.util.Optional;

/**
 * JPA-backed repository for per-user skill text reviews.
 */
@Repository
public interface JpaSkillReviewRepository extends JpaRepository<SkillReview, Long>, SkillReviewRepository {
    Optional<SkillReview> findBySkillIdAndUserId(Long skillId, String userId);

    @Query("""
            SELECT r FROM SkillReview r
            WHERE r.skillId = :skillId
              AND r.reviewStatus = com.iflytek.skillhub.domain.social.SkillReviewStatus.VISIBLE
              AND r.reviewText IS NOT NULL
              AND TRIM(r.reviewText) <> ''
            ORDER BY r.updatedAt DESC, r.id DESC
            """)
    Page<SkillReview> findVisibleReviewsBySkillId(Long skillId, Pageable pageable);

    @Query("""
            SELECT r FROM SkillReview r
            WHERE r.skillId = :skillId
              AND r.reviewText IS NOT NULL
              AND TRIM(r.reviewText) <> ''
            ORDER BY r.updatedAt DESC, r.id DESC
            """)
    Page<SkillReview> findReviewsBySkillId(Long skillId, Pageable pageable);

    void deleteBySkillId(Long skillId);
}
