package com.iflytek.skillhub.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.anyMap;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.ArgumentMatchers.nullable;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.iflytek.skillhub.domain.audit.AuditLogService;
import com.iflytek.skillhub.domain.namespace.Namespace;
import com.iflytek.skillhub.domain.namespace.NamespaceRepository;
import com.iflytek.skillhub.domain.namespace.NamespaceRole;
import com.iflytek.skillhub.domain.review.ReviewService;
import com.iflytek.skillhub.domain.skill.Skill;
import com.iflytek.skillhub.domain.skill.SkillVersion;
import com.iflytek.skillhub.domain.skill.SkillVersionRepository;
import com.iflytek.skillhub.domain.skill.SkillVersionStatus;
import com.iflytek.skillhub.domain.skill.SkillVisibility;
import com.iflytek.skillhub.domain.skill.service.SkillGovernanceService;
import com.iflytek.skillhub.domain.skill.service.SkillPublishService;
import com.iflytek.skillhub.domain.skill.service.SkillReviewSubmitService;
import com.iflytek.skillhub.domain.skill.service.SkillSlugResolutionService;
import com.iflytek.skillhub.dto.AdminSkillActionRequest;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;

import java.util.Map;
import java.util.Optional;

class SkillLifecycleAppServiceTest {

    private final NamespaceRepository namespaceRepository = mock(NamespaceRepository.class);
    private final SkillVersionRepository skillVersionRepository = mock(SkillVersionRepository.class);
    private final SkillGovernanceService skillGovernanceService = mock(SkillGovernanceService.class);
    private final ReviewService reviewService = mock(ReviewService.class);
    private final SkillPublishService skillPublishService = mock(SkillPublishService.class);
    private final SkillReviewSubmitService skillReviewSubmitService = mock(SkillReviewSubmitService.class);
    private final AuditLogService auditLogService = mock(AuditLogService.class);
    private final SkillSlugResolutionService skillSlugResolutionService = mock(SkillSlugResolutionService.class);
    private final SkillLifecycleAppService service = new SkillLifecycleAppService(
            mock(com.iflytek.skillhub.auth.rbac.RbacService.class), namespaceRepository,
            skillVersionRepository,
            skillGovernanceService,
            reviewService,
            skillPublishService,
            skillReviewSubmitService,
            auditLogService,
            skillSlugResolutionService
    );

    @Test
    void rereleaseReturnsAndAuditsTheAssignedVersion() {
        Namespace namespace = new Namespace("semi", "Global", "owner-1");
        ReflectionTestUtils.setField(namespace, "id", 7L);
        Skill skill = new Skill(7L, "demo-skill", "owner-1", SkillVisibility.PUBLIC);
        ReflectionTestUtils.setField(skill, "id", 11L);
        SkillVersion source = new SkillVersion(11L, "1.2.3", "owner-1");
        ReflectionTestUtils.setField(source, "id", 13L);
        SkillVersion assigned = new SkillVersion(11L, "2.0.0+20261206", "owner-1");
        ReflectionTestUtils.setField(assigned, "id", 14L);
        when(namespaceRepository.findBySlug("semi")).thenReturn(Optional.of(namespace));
        when(skillSlugResolutionService.resolve(7L, "demo-skill", "owner-1",
                SkillSlugResolutionService.Preference.CURRENT_USER)).thenReturn(skill);
        when(skillVersionRepository.findBySkillIdAndVersion(11L, "1.2.3")).thenReturn(Optional.of(source));
        var bump = com.iflytek.skillhub.domain.skill.metadata.SkillVersionBump.MAJOR;
        when(skillPublishService.rereleasePublishedVersion(eq(11L), eq("1.2.3"),
                org.mockito.ArgumentMatchers.isNull(), eq("owner-1"), anyMap(), eq(false),
                org.mockito.ArgumentMatchers.anySet(), org.mockito.ArgumentMatchers.isNull(), eq(bump)))
                .thenReturn(new SkillPublishService.PublishResult(11L, "demo-skill", assigned));
        var request = new com.iflytek.skillhub.dto.SkillVersionRereleaseRequest("99.0.0", false, bump);
        var response = service.rereleaseVersion("semi", "demo-skill", "1.2.3", request, "owner-1",
                Map.of(7L, NamespaceRole.OWNER), new AuditRequestContext("127.0.0.1", "JUnit"), null);
        assertThat(response.version()).isEqualTo("2.0.0+20261206");
        verify(auditLogService).record("owner-1", "RERELEASE_SKILL_VERSION", "SKILL_VERSION", 13L,
                null, "127.0.0.1", "JUnit", com.iflytek.skillhub.domain.audit.AuditDetail.of(
                        "sourceVersion", "1.2.3", "targetVersion", "2.0.0+20261206"));
    }

    @Test
    void archiveSkill_resolvesNamespaceAndDelegatesLifecycleMutation() {
        Namespace namespace = new Namespace("semi", "Global", "owner-1");
        ReflectionTestUtils.setField(namespace, "id", 7L);
        Skill skill = new Skill(7L, "demo-skill", "owner-1", SkillVisibility.PUBLIC);
        ReflectionTestUtils.setField(skill, "id", 11L);
        skill.setStatus(com.iflytek.skillhub.domain.skill.SkillStatus.ARCHIVED);

        when(namespaceRepository.findBySlug("semi")).thenReturn(Optional.of(namespace));
        when(skillSlugResolutionService.resolve(7L, "demo-skill", "owner-1", SkillSlugResolutionService.Preference.CURRENT_USER))
                .thenReturn(skill);
        when(skillGovernanceService.archiveSkill(eq(11L), eq("owner-1"), anyMap(), nullable(String.class), nullable(String.class), eq("cleanup"), org.mockito.ArgumentMatchers.anySet()))
                .thenReturn(skill);

        var response = service.archiveSkill(
                "semi",
                "demo-skill",
                new AdminSkillActionRequest("cleanup"),
                "owner-1",
                Map.of(7L, NamespaceRole.OWNER),
                new AuditRequestContext("127.0.0.1", "JUnit")
        );

        assertThat(response.skillId()).isEqualTo(11L);
        assertThat(response.action()).isEqualTo("ARCHIVE");
        assertThat(response.status()).isEqualTo("ARCHIVED");
        verify(skillGovernanceService).archiveSkill(11L, "owner-1", Map.of(7L, NamespaceRole.OWNER), "127.0.0.1", "JUnit", "cleanup", java.util.Set.of());
    }

    @Test
    void deleteVersion_locksAllSkillVersionsBeforeDelegatingLifecycleMutation() {
        Namespace namespace = new Namespace("semi", "Global", "owner-1");
        ReflectionTestUtils.setField(namespace, "id", 7L);
        Skill skill = new Skill(7L, "demo-skill", "owner-1", SkillVisibility.PUBLIC);
        ReflectionTestUtils.setField(skill, "id", 11L);
        SkillVersion version = new SkillVersion(11L, "1.0.0", "owner-1");
        ReflectionTestUtils.setField(version, "id", 13L);
        version.setStatus(SkillVersionStatus.REJECTED);
        SkillVersion retainedVersion = new SkillVersion(11L, "2.0.0", "owner-1");
        ReflectionTestUtils.setField(retainedVersion, "id", 14L);
        retainedVersion.setStatus(SkillVersionStatus.UPLOADED);

        when(namespaceRepository.findBySlug("semi")).thenReturn(Optional.of(namespace));
        when(skillSlugResolutionService.resolve(
                7L,
                "demo-skill",
                "owner-1",
                SkillSlugResolutionService.Preference.CURRENT_USER
        )).thenReturn(skill);
        when(skillVersionRepository.findBySkillIdForUpdate(11L))
                .thenReturn(java.util.List.of(version, retainedVersion));

        var response = service.deleteVersion(
                "semi",
                "demo-skill",
                "1.0.0",
                "owner-1",
                Map.of(7L, NamespaceRole.OWNER),
                new AuditRequestContext("127.0.0.1", "JUnit")
        );

        assertThat(response.versionId()).isEqualTo(13L);
        assertThat(response.action()).isEqualTo("DELETE_VERSION");
        verify(skillVersionRepository).findBySkillIdForUpdate(11L);
        verify(skillGovernanceService).deleteVersion(
                skill,
                version,
                "owner-1",
                Map.of(7L, NamespaceRole.OWNER),
                "127.0.0.1",
                "JUnit",
                "semi", java.util.Set.of()
        );
    }

    @Test
    void yankVersion_locksAllSkillVersionsBeforeDelegatingLifecycleMutation() {
        Namespace namespace = new Namespace("semi", "Global", "owner-1");
        ReflectionTestUtils.setField(namespace, "id", 7L);
        Skill skill = new Skill(7L, "demo-skill", "owner-1", SkillVisibility.PUBLIC);
        ReflectionTestUtils.setField(skill, "id", 11L);
        SkillVersion version = new SkillVersion(11L, "1.0.0", "owner-1");
        ReflectionTestUtils.setField(version, "id", 13L);
        version.setStatus(SkillVersionStatus.PUBLISHED);

        when(namespaceRepository.findBySlug("semi")).thenReturn(Optional.of(namespace));
        when(skillSlugResolutionService.resolve(
                7L,
                "demo-skill",
                "owner-1",
                SkillSlugResolutionService.Preference.CURRENT_USER
        )).thenReturn(skill);
        when(skillVersionRepository.findBySkillIdForUpdate(11L))
                .thenReturn(java.util.List.of(version));
        when(skillGovernanceService.yankVersion(
                eq(skill),
                eq(version),
                eq("owner-1"),
                anyMap(),
                nullable(String.class),
                nullable(String.class),
                eq("broken"), org.mockito.ArgumentMatchers.anySet()
        )).thenReturn(version);

        var response = service.yankVersion(
                "semi",
                "demo-skill",
                "1.0.0",
                new AdminSkillActionRequest("broken"),
                "owner-1",
                Map.of(7L, NamespaceRole.OWNER),
                new AuditRequestContext("127.0.0.1", "JUnit")
        );

        assertThat(response.versionId()).isEqualTo(13L);
        assertThat(response.action()).isEqualTo("YANK");
        verify(skillVersionRepository).findBySkillIdForUpdate(11L);
        verify(skillGovernanceService).yankVersion(
                skill,
                version,
                "owner-1",
                Map.of(7L, NamespaceRole.OWNER),
                "127.0.0.1",
                "JUnit",
                "broken", java.util.Set.of()
        );
    }
}
