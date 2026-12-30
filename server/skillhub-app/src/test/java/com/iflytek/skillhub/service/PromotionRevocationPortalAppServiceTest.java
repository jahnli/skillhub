package com.iflytek.skillhub.service;

import com.iflytek.skillhub.auth.rbac.RbacService;
import com.iflytek.skillhub.domain.namespace.NamespaceRole;
import com.iflytek.skillhub.domain.review.PromotionRevocationRequest;
import com.iflytek.skillhub.domain.review.PromotionRevocationRequestRepository;
import com.iflytek.skillhub.domain.shared.exception.DomainForbiddenException;
import com.iflytek.skillhub.domain.skill.Skill;
import com.iflytek.skillhub.domain.skill.SkillRepository;
import com.iflytek.skillhub.domain.skill.SkillVisibility;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class PromotionRevocationPortalAppServiceTest {
    @Mock PromotionRevocationRequestRepository repository;
    @Mock SkillRepository skillRepository;
    @Mock RbacService rbacService;
    @Mock com.iflytek.skillhub.domain.skill.SkillOwnerAccessPolicy ownerAccess;
    private PromotionRevocationPortalAppService service;

    @BeforeEach
    void setUp() {
        service = new PromotionRevocationPortalAppService(repository, skillRepository, rbacService, ownerAccess);
    }

    @Test
    void sourceHistoryRejectsUnrelatedReader() {
        Skill source = new Skill(2L, "foo", "owner-1", SkillVisibility.PUBLIC);
        when(rbacService.getUserRoleCodes("other")).thenReturn(Set.of());
        when(skillRepository.findById(10L)).thenReturn(Optional.of(source));

        assertThatThrownBy(() -> service.history(10L, "other", Map.of()))
                .isInstanceOf(DomainForbiddenException.class);
    }

    @Test
    void maintainerOfAHandedOverSkillCanReadSourceHistory() {
        Skill source = new Skill(2L, "foo", "former-owner", SkillVisibility.PUBLIC);
        source.convertToNamespaceOwned("maintainer-1");
        when(rbacService.getUserRoleCodes("maintainer-1")).thenReturn(Set.of());
        when(skillRepository.findById(10L)).thenReturn(Optional.of(source));
        when(ownerAccess.isResponsible(source, "maintainer-1")).thenReturn(true);
        when(repository.findBySourceSkillIdOrderBySubmittedAtDesc(10L)).thenReturn(List.of());

        assertThat(service.history(10L, "maintainer-1", Map.of())).isEmpty();
    }

    @Test
    void teamAdministratorCanReadSourceHistory() {
        Skill source = new Skill(2L, "foo", "owner-1", SkillVisibility.PUBLIC);
        when(rbacService.getUserRoleCodes("team-admin")).thenReturn(Set.of());
        when(skillRepository.findById(10L)).thenReturn(Optional.of(source));
        when(repository.findBySourceSkillIdOrderBySubmittedAtDesc(10L)).thenReturn(List.of());

        assertThat(service.history(10L, "team-admin", Map.of(2L, NamespaceRole.ADMIN))).isEmpty();
        verify(repository).findBySourceSkillIdOrderBySubmittedAtDesc(10L);
    }

    @Test
    void reviewedHistoryIsPagedAndPlatformAdminOnly() {
        PromotionRevocationRequest reviewed = new PromotionRevocationRequest(
                4L, 10L, 30L, 2L, 1L, "foo", "owner-1", "withdraw");
        reviewed.review(com.iflytek.skillhub.domain.review.ReviewTaskStatus.APPROVED,
                "admin-1", "ok", java.time.Instant.parse("2026-10-09T00:00:00Z"));
        when(rbacService.getUserRoleCodes("admin-1")).thenReturn(Set.of("SKILL_ADMIN"));
        var pageable = PageRequest.of(0, 20,
                Sort.by(Sort.Order.desc("reviewedAt"), Sort.Order.desc("id")));
        when(repository.findByStatusIn(List.of(
                com.iflytek.skillhub.domain.review.ReviewTaskStatus.APPROVED,
                com.iflytek.skillhub.domain.review.ReviewTaskStatus.REJECTED), pageable))
                .thenReturn(new PageImpl<>(List.of(reviewed), pageable, 1));

        var result = service.reviewedHistory("admin-1", 0, 20);

        assertThat(result.total()).isEqualTo(1);
        assertThat(result.items()).hasSize(1);
        assertThat(result.items().get(0).status()).isEqualTo("APPROVED");
    }
}
