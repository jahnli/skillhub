package com.iflytek.skillhub.domain.social;

import com.iflytek.skillhub.domain.shared.exception.DomainBadRequestException;
import com.iflytek.skillhub.domain.shared.exception.DomainConflictException;
import com.iflytek.skillhub.domain.shared.exception.DomainNotFoundException;
import com.iflytek.skillhub.domain.skill.Skill;
import com.iflytek.skillhub.domain.skill.SkillRepository;
import com.iflytek.skillhub.domain.skill.SkillVisibility;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.*;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.dao.DataIntegrityViolationException;

import java.util.Optional;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SkillReviewServiceTest {
    @Mock SkillReviewRepository reviewRepository;
    @Mock SkillRepository skillRepository;
    @InjectMocks SkillReviewService service;

    private Skill skill() {
        return new Skill(1L, "skill-1", "owner-1", SkillVisibility.PUBLIC);
    }

    @Test
    void upsertReview_creates_text_review() {
        when(skillRepository.findById(1L)).thenReturn(Optional.of(skill()));
        when(reviewRepository.findBySkillIdAndUserId(1L, "user-1")).thenReturn(Optional.empty());
        when(reviewRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        SkillReview review = service.upsertReview(1L, "user-1", "  Useful skill.  ");

        assertThat(review.getReviewText()).isEqualTo("Useful skill.");
        assertThat(review.getReviewStatus()).isEqualTo(SkillReviewStatus.VISIBLE);
    }

    @Test
    void upsertReview_preserves_hidden_status_when_author_edits() {
        when(skillRepository.findById(1L)).thenReturn(Optional.of(skill()));
        SkillReview existing = new SkillReview(1L, "user-1");
        existing.updateReview("Original review");
        existing.hideReview("moderator-1", "Policy violation");
        when(reviewRepository.findBySkillIdAndUserId(1L, "user-1")).thenReturn(Optional.of(existing));
        when(reviewRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));

        SkillReview review = service.upsertReview(1L, "user-1", "Edited review");

        assertThat(review.getReviewStatus()).isEqualTo(SkillReviewStatus.HIDDEN);
        assertThat(review.getReviewText()).isEqualTo("Edited review");
    }

    @Test
    void upsertReview_rejects_blank_or_too_long_text() {
        when(skillRepository.findById(1L)).thenReturn(Optional.of(skill()));
        when(reviewRepository.findBySkillIdAndUserId(1L, "user-1")).thenReturn(Optional.empty());

        assertThatThrownBy(() -> service.upsertReview(1L, "user-1", "  "))
                .isInstanceOf(DomainBadRequestException.class);
        assertThatThrownBy(() -> service.upsertReview(1L, "user-1", "x".repeat(2001)))
                .isInstanceOf(DomainBadRequestException.class);
    }

    @Test
    void upsertReview_mapsConcurrentFirstInsertToConflict() {
        when(skillRepository.findById(1L)).thenReturn(Optional.of(skill()));
        when(reviewRepository.findBySkillIdAndUserId(1L, "user-1")).thenReturn(Optional.empty());
        when(reviewRepository.save(any())).thenAnswer(invocation -> invocation.getArgument(0));
        doThrow(new DataIntegrityViolationException("duplicate review"))
                .when(reviewRepository).flush();

        assertThatThrownBy(() -> service.upsertReview(1L, "user-1", "Useful"))
                .isInstanceOf(DomainConflictException.class)
                .hasMessage("error.request.conflict");

    }

    @Test
    void clearReview_keeps_review_row() {
        when(skillRepository.findById(1L)).thenReturn(Optional.of(skill()));
        SkillReview existing = new SkillReview(1L, "user-1");
        existing.updateReview("Useful skill");
        when(reviewRepository.findBySkillIdAndUserId(1L, "user-1")).thenReturn(Optional.of(existing));
        when(reviewRepository.save(existing)).thenReturn(existing);

        SkillReview result = service.clearReview(1L, "user-1");

        assertThat(result.hasReview()).isFalse();
        assertThat(result.getReviewStatus()).isEqualTo(SkillReviewStatus.VISIBLE);
    }

    @Test
    void clearAndResubmitReview_preservesHiddenModerationState() {
        when(skillRepository.findById(1L)).thenReturn(Optional.of(skill()));
        SkillReview existing = new SkillReview(1L, "user-1");
        existing.updateReview("Hidden review");
        existing.hideReview("moderator-1", "Policy violation");
        when(reviewRepository.findBySkillIdAndUserId(1L, "user-1"))
                .thenReturn(Optional.of(existing));
        when(reviewRepository.save(existing)).thenReturn(existing);

        service.clearReview(1L, "user-1");
        SkillReview resubmitted = service.upsertReview(1L, "user-1", "Rewritten review");

        assertThat(resubmitted.getReviewStatus()).isEqualTo(SkillReviewStatus.HIDDEN);
        assertThat(resubmitted.getModeratedBy()).isEqualTo("moderator-1");
        assertThat(resubmitted.getModerationReason()).isEqualTo("Policy violation");
        assertThat(resubmitted.getReviewText()).isEqualTo("Rewritten review");
        verify(reviewRepository, times(2)).flush();
    }

    @Test
    void moderator_can_hide_and_restore_review() {
        SkillReview existing = new SkillReview(1L, "user-1");
        existing.updateReview("Useful skill");
        when(reviewRepository.findById(7L)).thenReturn(Optional.of(existing));
        when(reviewRepository.save(existing)).thenReturn(existing);

        SkillReview hidden = service.hideReview(7L, "moderator-1", "Off topic");
        assertThat(hidden.getReviewStatus()).isEqualTo(SkillReviewStatus.HIDDEN);
        assertThat(hidden.getModeratedBy()).isEqualTo("moderator-1");
        assertThat(hidden.getModerationReason()).isEqualTo("Off topic");

        SkillReview restored = service.restoreReview(7L, "moderator-2");
        assertThat(restored.getReviewStatus()).isEqualTo(SkillReviewStatus.VISIBLE);
        assertThat(restored.getModeratedBy()).isEqualTo("moderator-2");
        assertThat(restored.getModerationReason()).isNull();
    }

    @Test
    void moderationReason_acceptsFiveHundredCharactersAndRejectsFiveHundredOne() {
        SkillReview valid = new SkillReview(1L, "user-1");
        valid.updateReview("Useful skill");
        SkillReview invalid = new SkillReview(1L, "user-2");
        invalid.updateReview("Another useful skill");
        when(reviewRepository.findById(7L)).thenReturn(Optional.of(valid));
        when(reviewRepository.findById(8L)).thenReturn(Optional.of(invalid));
        when(reviewRepository.save(valid)).thenReturn(valid);

        SkillReview hidden = service.hideReview(7L, "moderator", "x".repeat(500));
        assertThat(hidden.getModerationReason()).hasSize(500);

        assertThatThrownBy(() -> service.hideReview(8L, "moderator", "x".repeat(501)))
                .isInstanceOf(DomainBadRequestException.class)
                .hasMessage("error.skillReview.reason.tooLong");
        verify(reviewRepository, never()).save(invalid);
    }

    @Test
    void clearReview_throws_when_review_was_cleared() {
        when(skillRepository.findById(1L)).thenReturn(Optional.of(skill()));
        when(reviewRepository.findBySkillIdAndUserId(1L, "user-1"))
                .thenReturn(Optional.of(new SkillReview(1L, "user-1")));

        assertThatThrownBy(() -> service.clearReview(1L, "user-1"))
                .isInstanceOf(DomainNotFoundException.class);
    }
}
