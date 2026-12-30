package com.iflytek.skillhub.domain.review;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import java.util.Optional;

/** Historical promotion records and foreign key cleanup for permanent skill deletion. */
public interface PromotionRequestRepository {
    Optional<PromotionRequest> findById(Long id);
    Page<PromotionRequest> findHistoryByStatusOrderByReviewedAtAsc(ReviewTaskStatus status, Pageable pageable);
    Page<PromotionRequest> findHistoryByStatusOrderByReviewedAtDesc(ReviewTaskStatus status, Pageable pageable);
    boolean existsByTargetNamespaceId(Long namespaceId);
    void deleteBySourceSkillId(Long sourceSkillId);
    void detachDeletedTarget(Long skillId);
}
