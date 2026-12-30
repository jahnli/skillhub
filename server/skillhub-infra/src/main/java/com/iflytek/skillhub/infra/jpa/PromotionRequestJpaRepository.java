package com.iflytek.skillhub.infra.jpa;

import com.iflytek.skillhub.domain.review.PromotionRequest;
import com.iflytek.skillhub.domain.review.PromotionRequestRepository;
import com.iflytek.skillhub.domain.review.ReviewTaskStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

/** Historical promotion records and foreign key cleanup for permanent skill deletion. */
@Repository
public interface PromotionRequestJpaRepository extends JpaRepository<PromotionRequest, Long>,
                                                       PromotionRequestRepository {

    @Query(
            value = """
                SELECT p
                FROM PromotionRequest p
                WHERE p.status = :status
                ORDER BY CASE WHEN p.reviewedAt IS NULL THEN 1 ELSE 0 END ASC,
                         p.reviewedAt ASC,
                         p.id ASC
            """,
            countQuery = "SELECT COUNT(p) FROM PromotionRequest p WHERE p.status = :status"
    )
    Page<PromotionRequest> findHistoryByStatusOrderByReviewedAtAsc(@Param("status") ReviewTaskStatus status,
                                                                   Pageable pageable);

    @Query(
            value = """
                SELECT p
                FROM PromotionRequest p
                WHERE p.status = :status
                ORDER BY CASE WHEN p.reviewedAt IS NULL THEN 1 ELSE 0 END ASC,
                         p.reviewedAt DESC,
                         p.id DESC
            """,
            countQuery = "SELECT COUNT(p) FROM PromotionRequest p WHERE p.status = :status"
    )
    Page<PromotionRequest> findHistoryByStatusOrderByReviewedAtDesc(@Param("status") ReviewTaskStatus status,
                                                                    Pageable pageable);

    boolean existsByTargetNamespaceId(Long targetNamespaceId);

    void deleteBySourceSkillId(Long sourceSkillId);

    @Modifying(flushAutomatically = true)
    @Query(nativeQuery = true, value = """
            UPDATE promotion_request
               SET target_skill_id_snapshot = target_skill_id,
                   target_version_id_snapshot = target_version_id,
                   target_skill_id = NULL,
                   target_version_id = NULL,
                   version = version + 1
             WHERE target_skill_id = :skillId
            """)
    void detachDeletedTarget(@Param("skillId") Long skillId);
}
