package com.iflytek.skillhub.domain.social;

import com.iflytek.skillhub.domain.shared.exception.DomainConflictException;
import com.iflytek.skillhub.domain.shared.exception.DomainNotFoundException;
import com.iflytek.skillhub.domain.skill.SkillRepository;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

/**
 * Domain service for skill text reviews and their moderation state.
 */
@Service
public class SkillReviewService {
    private final SkillReviewRepository reviewRepository;
    private final SkillRepository skillRepository;

    public SkillReviewService(SkillReviewRepository reviewRepository,
                              SkillRepository skillRepository) {
        this.reviewRepository = reviewRepository;
        this.skillRepository = skillRepository;
    }

    @Transactional
    public SkillReview upsertReview(Long skillId, String userId, String reviewText) {
        ensureSkillExists(skillId);
        SkillReview review = reviewRepository.findBySkillIdAndUserId(skillId, userId)
                .orElseGet(() -> new SkillReview(skillId, userId));
        review.updateReview(reviewText);
        SkillReview saved;
        try {
            saved = reviewRepository.save(review);
            reviewRepository.flush();
        } catch (DataIntegrityViolationException exception) {
            throw new DomainConflictException("error.request.conflict");
        }
        return saved;
    }

    @Transactional
    public SkillReview clearReview(Long skillId, String userId) {
        ensureSkillExists(skillId);
        SkillReview review = reviewRepository.findBySkillIdAndUserId(skillId, userId)
                .filter(SkillReview::hasReview)
                .orElseThrow(() -> new DomainNotFoundException("error.skillReview.notFound"));
        review.clearReview();
        SkillReview saved = reviewRepository.save(review);
        reviewRepository.flush();
        return saved;
    }

    @Transactional
    public SkillReview hideReview(Long reviewId, String moderatorId, String reason) {
        SkillReview review = findReview(reviewId);
        review.hideReview(moderatorId, reason);
        SkillReview saved = reviewRepository.save(review);
        reviewRepository.flush();
        return saved;
    }

    @Transactional
    public SkillReview restoreReview(Long reviewId, String moderatorId) {
        SkillReview review = findReview(reviewId);
        review.restoreReview(moderatorId);
        SkillReview saved = reviewRepository.save(review);
        reviewRepository.flush();
        return saved;
    }

    public Optional<SkillReview> getUserReview(Long skillId, String userId) {
        ensureSkillExists(skillId);
        return reviewRepository.findBySkillIdAndUserId(skillId, userId)
                .filter(SkillReview::hasReview);
    }

    public Optional<SkillReview> getUserFeedback(Long skillId, String userId) {
        ensureSkillExists(skillId);
        return reviewRepository.findBySkillIdAndUserId(skillId, userId);
    }

    private SkillReview findReview(Long reviewId) {
        return reviewRepository.findById(reviewId)
                .filter(SkillReview::hasReview)
                .orElseThrow(() -> new DomainNotFoundException("error.skillReview.notFound"));
    }

    private void ensureSkillExists(Long skillId) {
        if (skillRepository.findById(skillId).isEmpty()) {
            throw new DomainNotFoundException("skill.not_found", skillId);
        }
    }
}
