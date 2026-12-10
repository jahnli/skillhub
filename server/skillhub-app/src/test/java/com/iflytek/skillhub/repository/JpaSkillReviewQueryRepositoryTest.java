package com.iflytek.skillhub.repository;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.iflytek.skillhub.domain.social.SkillReview;
import com.iflytek.skillhub.domain.social.SkillReviewRepository;
import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.domain.user.UserAccountRepository;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

@ExtendWith(MockitoExtension.class)
class JpaSkillReviewQueryRepositoryTest {

    @Mock private SkillReviewRepository reviewRepository;
    @Mock private UserAccountRepository userAccountRepository;

    @Test
    void assemblesAuthorProfileWithoutPerRowUserQueries() {
        SkillReview review = new SkillReview(10L, "author-1");
        review.updateReview("excellent");
        UserAccount author = new UserAccount("author-1", "Alice", null, "avatar.png");
        PageRequest page = PageRequest.of(0, 20);
        when(reviewRepository.findVisibleReviewsBySkillId(10L, page))
                .thenReturn(new PageImpl<>(List.of(review), page, 1));
        when(userAccountRepository.findByIdIn(List.of("author-1"))).thenReturn(List.of(author));

        var result = new JpaSkillReviewQueryRepository(reviewRepository, userAccountRepository)
                .list(10L, "author-1", false, page);

        assertThat(result.getContent()).singleElement().satisfies(response -> {
            assertThat(response.displayName()).isEqualTo("Alice");
            assertThat(response.avatarUrl()).isEqualTo("avatar.png");
            assertThat(response.reviewText()).isEqualTo("excellent");
            assertThat(response.authoredByViewer()).isTrue();
            assertThat(response.status()).isEqualTo("VISIBLE");
            assertThat(response.userId()).isNull();
            assertThat(response.moderationReason()).isNull();
        });
        verify(userAccountRepository).findByIdIn(List.of("author-1"));
    }

    @Test
    void administratorListingIncludesModerationDetails() {
        SkillReview review = new SkillReview(10L, "author-1");
        review.updateReview("off topic");
        review.hideReview("admin", "Policy violation");
        PageRequest page = PageRequest.of(0, 20);
        when(reviewRepository.findReviewsBySkillId(10L, page))
                .thenReturn(new PageImpl<>(List.of(review), page, 1));
        when(userAccountRepository.findByIdIn(List.of("author-1"))).thenReturn(List.of());

        var result = new JpaSkillReviewQueryRepository(reviewRepository, userAccountRepository)
                .list(10L, "admin", true, page);

        assertThat(result.getContent()).singleElement().satisfies(response -> {
            assertThat(response.userId()).isEqualTo("author-1");
            assertThat(response.moderationReason()).isEqualTo("Policy violation");
            assertThat(response.status()).isEqualTo("HIDDEN");
        });
    }
}
