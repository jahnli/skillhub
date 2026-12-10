package com.iflytek.skillhub.service;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.iflytek.skillhub.domain.shared.exception.*;
import com.iflytek.skillhub.domain.skill.*;
import com.iflytek.skillhub.domain.social.SkillLikeRepository;
import com.iflytek.skillhub.dto.SkillLikeUserResponse;
import com.iflytek.skillhub.repository.SkillLikeQueryRepository;
import java.time.Instant;
import java.util.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;

class SkillLikeAppServiceTest {
    private final SkillRepository skills = mock(SkillRepository.class);
    private final SkillVersionRepository versions = mock(SkillVersionRepository.class);
    private final SkillLikeRepository likes = mock(SkillLikeRepository.class);
    private final SkillLikeQueryRepository query = mock(SkillLikeQueryRepository.class);
    private final VisibilityChecker visibility = mock(VisibilityChecker.class);
    private final SkillLikeAppService service = new SkillLikeAppService(skills, versions, visibility, likes, query);
    private final Skill skill = mock(Skill.class);

    @BeforeEach void setup() {
        when(skills.findById(10L)).thenReturn(Optional.of(skill));
    }

    @Test void deniedSkillCannotExposeCountProfilesOrReceiveLikes() {
        assertThatThrownBy(() -> service.summary(10L, "outsider", Map.of(), Set.of())).isInstanceOf(DomainForbiddenException.class);
        assertThatThrownBy(() -> service.list(10L, "outsider", Map.of(), Set.of(), 0, 20)).isInstanceOf(DomainForbiddenException.class);
        assertThatThrownBy(() -> service.like(10L, "outsider", Map.of(), Set.of())).isInstanceOf(DomainForbiddenException.class);
        verifyNoInteractions(likes, query, versions);
    }

    @Test void anonymousSummaryUsesSamePageForCountAndPreviewWithoutLookingUpPersonalState() {
        when(visibility.canAccess(skill, null, Map.of(), Set.of())).thenReturn(true);
        var person = new SkillLikeUserResponse(1L, "Name", null, Instant.EPOCH, null);
        when(query.list(10L, PageRequest.of(0, 5), null)).thenReturn(new PageImpl<>(List.of(person), PageRequest.of(0, 5), 27));
        var result = service.summary(10L, null, null, null);
        assertThat(result.total()).isEqualTo(27);
        assertThat(result.liked()).isFalse();
        assertThat(result.recentUsers()).containsExactly(person);
        verifyNoInteractions(likes);
        verify(query).list(10L, PageRequest.of(0, 5), null);
    }

    @Test void publishedSkillLikesUseAtomicInsertAndRepeatedRequestDoesNotFail() {
        when(visibility.canAccess(skill, "user", Map.of(), Set.of())).thenReturn(true);
        when(skill.getStatus()).thenReturn(SkillStatus.ACTIVE);
        when(skill.getLatestVersionId()).thenReturn(20L);
        SkillVersion version = mock(SkillVersion.class);
        when(version.getStatus()).thenReturn(SkillVersionStatus.PUBLISHED);
        when(versions.findById(20L)).thenReturn(Optional.of(version));
        when(likes.insertIfAbsent(10L, "user")).thenReturn(1, 0);
        service.like(10L, "user", Map.of(), Set.of());
        service.like(10L, "user", Map.of(), Set.of());
        verify(likes, times(2)).insertIfAbsent(10L, "user");
    }

    @Test void authorizedSummaryPassesViewerToDirectoryQuery() {
        when(visibility.canAccess(skill, "viewer", Map.of(), Set.of())).thenReturn(true);
        when(query.list(10L, PageRequest.of(0, 5), "viewer"))
                .thenReturn(new PageImpl<>(List.of(), PageRequest.of(0, 5), 0));
        service.summary(10L, "viewer", Map.of(), Set.of());
        verify(query).list(10L, PageRequest.of(0, 5), "viewer");
    }

    @Test void unpublishedSkillCannotReceiveLike() {
        when(visibility.canAccess(skill, "user", Map.of(), Set.of())).thenReturn(true);
        when(skill.getStatus()).thenReturn(SkillStatus.ACTIVE);
        assertThatThrownBy(() -> service.like(10L, "user", Map.of(), Set.of()))
                .isInstanceOf(DomainBadRequestException.class).hasMessage("error.skillLike.notInteractable");
        verifyNoInteractions(likes);
    }

    @Test void listBoundsRejectInvalidPagesAndPassValidPagination() {
        when(visibility.canAccess(skill, "user", Map.of(), Set.of())).thenReturn(true);
        for (int[] args : List.of(new int[]{-1,20}, new int[]{0,0}, new int[]{0,101})) {
            assertThatThrownBy(() -> service.list(10L, "user", Map.of(), Set.of(), args[0], args[1]))
                    .isInstanceOf(DomainBadRequestException.class);
        }
        when(query.list(10L, PageRequest.of(2, 20), "user")).thenReturn(new PageImpl<>(List.of(), PageRequest.of(2, 20), 27));
        assertThat(service.list(10L, "user", Map.of(), Set.of(), 2, 20).page()).isEqualTo(2);
        verify(query).list(10L, PageRequest.of(2, 20), "user");
    }

    @Test void withdrawingIsIdempotentAndOnlyUsesCurrentUserEvenWithoutResourceAccess() {
        service.unlike(10L, "user");
        service.unlike(10L, "user");
        verify(likes, times(2)).deleteForUser(10L, "user");
        verifyNoInteractions(visibility, query);
    }

    @Test void missingSkillDoesNotExposeLikeData() {
        when(skills.findById(10L)).thenReturn(Optional.empty());
        assertThatThrownBy(() -> service.summary(10L, null, Map.of(), Set.of())).isInstanceOf(DomainNotFoundException.class);
        verifyNoInteractions(query, likes);
    }
}
