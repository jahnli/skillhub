package com.iflytek.skillhub.service;

import com.iflytek.skillhub.auth.rbac.RbacService;
import com.iflytek.skillhub.domain.namespace.*;
import com.iflytek.skillhub.domain.review.*;
import com.iflytek.skillhub.domain.security.*;
import com.iflytek.skillhub.domain.shared.exception.DomainBadRequestException;
import com.iflytek.skillhub.domain.skill.*;
import com.iflytek.skillhub.dto.BatchReviewRequest;
import com.iflytek.skillhub.support.NamespaceAccessTestSupport;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.LongStream;
import java.util.stream.Stream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.Arguments;
import org.junit.jupiter.params.provider.EnumSource;
import org.junit.jupiter.params.provider.MethodSource;
import org.springframework.context.support.StaticMessageSource;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.TransactionStatus;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class BatchReviewAppServiceTest {
    ReviewPortalAppService portal = mock(ReviewPortalAppService.class);
    ReviewTaskRepository reviews = mock(ReviewTaskRepository.class);
    SkillRepository skills = mock(SkillRepository.class);
    SkillVersionRepository versions = mock(SkillVersionRepository.class);
    SecurityAuditRepository audits = mock(SecurityAuditRepository.class);
    NamespaceRepository namespaces = mock(NamespaceRepository.class);
    NamespaceMemberRepository members = mock(NamespaceMemberRepository.class);
    RbacService rbac = mock(RbacService.class);
    PlatformTransactionManager transactions = mock(PlatformTransactionManager.class);
    EntityManager em = mock(EntityManager.class);
    BatchReviewAppService service;

    @BeforeEach void setup() {
        when(transactions.getTransaction(any())).thenAnswer(call -> mock(TransactionStatus.class));
        when(rbac.getUserRoleCodes("admin")).thenReturn(Set.of("SUPER_ADMIN"));
        Namespace ns = mock(Namespace.class);
        when(ns.getType()).thenReturn(NamespaceType.TEAM);
        when(ns.getStatus()).thenReturn(NamespaceStatus.ACTIVE);
        when(namespaces.findById(10L)).thenReturn(Optional.of(ns));
        when(namespaces.findLockedById(10L)).thenReturn(Optional.of(ns));
        service = new BatchReviewAppService(portal, reviews, skills, versions, audits,
                namespaces, NamespaceAccessTestSupport.manual(members),
                new ReviewPermissionChecker(), rbac, em,
                new StaticMessageSource(), transactions);
    }

    void ready(long id) {
        ReviewTask task = mock(ReviewTask.class);
        when(task.getId()).thenReturn(id);
        when(task.getAvatarCandidateId()).thenReturn(null);
        when(task.getSubjectType()).thenReturn(ReviewSubjectType.SKILL_VERSION);
        when(task.getNamespaceId()).thenReturn(10L);
        when(task.getSkillId()).thenReturn(id + 100);
        when(task.getSkillVersionId()).thenReturn(id + 200);
        when(task.getSubmittedBy()).thenReturn("author");
        when(task.getStatus()).thenReturn(ReviewTaskStatus.PENDING);
        when(reviews.findById(id)).thenReturn(Optional.of(task));
        when(skills.findLockedById(id + 100)).thenReturn(Optional.of(mock(Skill.class)));
        SkillVersion version = mock(SkillVersion.class);
        when(version.getId()).thenReturn(id + 200);
        when(version.getStatus()).thenReturn(SkillVersionStatus.PENDING_REVIEW);
        when(versions.findById(id + 200)).thenReturn(Optional.of(version));
        when(versions.findByIdForUpdate(id + 200)).thenReturn(Optional.of(version));
        SecurityAudit audit = new SecurityAudit(id + 200, ScannerType.SKILL_SCANNER, "scan-" + id);
        audit.setVerdict(SecurityVerdict.SAFE); audit.setIsSafe(true); audit.setScannedAt(Instant.now());
        when(audits.findLatestActiveByVersionIdAndScannerType(id + 200, ScannerType.SKILL_SCANNER)).thenReturn(Optional.of(audit));
    }
    BatchReviewRequest request(List<Long> ids) { return new BatchReviewRequest(ids, BatchReviewRequest.Action.APPROVE, "checked"); }

    @Test void approvalCommentIsOptionalForGithubSync() {
        ready(1);
        when(reviews.findById(1L).orElseThrow().getOriginType()).thenReturn(ReviewOriginType.GITHUB_SYNC);
        var request = new BatchReviewRequest(List.of(1L), BatchReviewRequest.Action.APPROVE, null);

        assertThat(service.process(request, "admin", null, true).items().getFirst().outcome()).isEqualTo("READY");
        assertThat(service.process(request, "admin", null, false).items().getFirst().outcome()).isEqualTo("APPROVED");
        verify(portal).approveReview(1L, null, "admin", Map.of(), null);
    }

    @Test void previewChecksWithoutDispatchingDecisions() {
        ready(1); ready(2);
        when(audits.findLatestActiveByVersionIdAndScannerType(202L, ScannerType.SKILL_SCANNER)).thenReturn(Optional.empty());
        var result = service.process(request(List.of(1L, 2L)), "admin", null, true);
        assertThat(result.items()).extracting(item -> item.outcome()).containsExactly("READY", "READY");
        assertThat(result.items()).extracting(item -> item.reason()).containsExactly("review.batch.ready", "review.batch.readyWithScanWarning");
        verifyNoInteractions(portal);
        verify(skills, never()).findLockedById(any());
    }

    @ParameterizedTest
    @MethodSource("reviewableScans")
    void scanWarningsCanBeApprovedWithinBatch(SecurityAudit scan, boolean warning) {
        ready(1);
        when(audits.findLatestActiveByVersionIdAndScannerType(201L, ScannerType.SKILL_SCANNER))
                .thenReturn(Optional.ofNullable(scan));

        var preview = service.process(request(List.of(1L)), "admin", null, true).items().getFirst();
        assertThat(preview.outcome()).isEqualTo("READY");
        assertThat(preview.reason()).isEqualTo(warning ? "review.batch.readyWithScanWarning" : "review.batch.ready");
        verifyNoInteractions(portal);

        assertThat(service.process(request(List.of(1L)), "admin", null, false).items().getFirst().outcome())
                .isEqualTo("APPROVED");
        verify(portal).approveReview(1L, "checked", "admin", Map.of(), null);
        verify(audits, never()).save(any());
    }

    static Stream<Arguments> reviewableScans() {
        Instant scannedAt = Instant.parse("2026-11-29T00:00:00Z");
        return Stream.of(
                Arguments.of(null, true),
                Arguments.of(scan(SecurityVerdict.SAFE, true, scannedAt, null), false),
                Arguments.of(scan(SecurityVerdict.SUSPICIOUS, false, scannedAt, null), true),
                Arguments.of(scan(SecurityVerdict.DANGEROUS, false, scannedAt, null), true),
                Arguments.of(scan(SecurityVerdict.BLOCKED, false, scannedAt, null), true),
                Arguments.of(scan(SecurityVerdict.SAFE, false, scannedAt, null), true),
                Arguments.of(scan(SecurityVerdict.SAFE, true, null, null), true),
                Arguments.of(scan(SecurityVerdict.SAFE, true, scannedAt, "analyzer failed"), true));
    }

    static SecurityAudit scan(SecurityVerdict verdict, boolean safe, Instant scannedAt, String failure) {
        SecurityAudit scan = new SecurityAudit(201L, ScannerType.SKILL_SCANNER, "scan-1");
        scan.setVerdict(verdict); scan.setIsSafe(safe); scan.setScannedAt(scannedAt);
        if (failure != null) scan.markFailed(scannedAt, failure);
        return scan;
    }

    @ParameterizedTest
    @EnumSource(value = SkillVersionStatus.class, names = {"PENDING_REVIEW", "SCANNING"}, mode = EnumSource.Mode.EXCLUDE)
    void versionsOutsidePendingReviewRemainBlocked(SkillVersionStatus status) {
        ready(1);
        when(versions.findById(201L).orElseThrow().getStatus()).thenReturn(status);
        for (boolean preview : new boolean[]{true, false}) {
            var item = service.process(request(List.of(1L)), "admin", null, preview).items().getFirst();
            assertThat(item.outcome()).isEqualTo("SKIPPED");
            assertThat(item.reason()).isEqualTo("review.batch.scanRequired");
        }
        verifyNoInteractions(portal);
    }

    @Test void scanStartedAfterPreviewStillBlocksDecision() {
        ready(1);
        assertThat(service.process(request(List.of(1L)), "admin", null, true).items().getFirst().outcome()).isEqualTo("READY");
        when(versions.findById(201L).orElseThrow().getStatus()).thenReturn(SkillVersionStatus.SCANNING);
        assertThat(service.process(request(List.of(1L)), "admin", null, false).items().getFirst().reason())
                .isEqualTo("review.approve.scan_in_progress");
        verifyNoInteractions(portal);
    }
    @Test void oneFailureRollsBackOnlyThatItemAndNextItemStillCommits() {
        ready(1); ready(2);
        when(portal.approveReview(eq(1L), any(), eq("admin"), any(), any())).thenThrow(new DomainBadRequestException("conflict"));
        var result = service.process(request(List.of(1L, 2L)), "admin", null, false);
        assertThat(result.items()).extracting(item -> item.outcome()).containsExactly("SKIPPED", "APPROVED");
        verify(transactions).rollback(any()); verify(transactions).commit(any());
        verify(transactions, times(2)).getTransaction(argThat(def -> def.getPropagationBehavior() == TransactionDefinition.PROPAGATION_REQUIRES_NEW));
    }
    @Test void authorizationIsReloadedAfterLocksAndBeforeEveryDecision() {
        ready(1); ready(2);
        when(rbac.getUserRoleCodes("admin")).thenReturn(Set.of("SUPER_ADMIN"), Set.of("SUPER_ADMIN"), Set.of(), Set.of());
        var result = service.process(request(List.of(1L, 2L)), "admin", null, false);
        assertThat(result.items()).extracting(item -> item.outcome()).containsExactly("APPROVED", "SKIPPED");
        verify(portal, never()).approveReview(eq(2L), any(), any(), any(), any());
    }
    @Test void cannotApproveScanningVersionOrUnsupportedReviewKind() {
        ready(1); ready(2);
        when(reviews.findById(2L).orElseThrow().getAvatarCandidateId()).thenReturn(99L);
        when(versions.findById(201L).orElseThrow().getStatus()).thenReturn(SkillVersionStatus.SCANNING);
        var result = service.process(request(List.of(1L, 2L)), "admin", null, false);
        assertThat(result.items()).extracting(item -> item.reason()).containsExactly("review.approve.scan_in_progress", "review.batch.unsupported");
        verifyNoInteractions(portal);
    }
    @Test void duplicateAndOversizedRequestsAreRejectedBeforeAnyWork() {
        assertThatThrownBy(() -> service.process(request(List.of(1L,1L)), "admin", null, false)).isInstanceOf(DomainBadRequestException.class);
        assertThatThrownBy(() -> service.process(request(LongStream.rangeClosed(1,51).boxed().toList()), "admin", null, false)).isInstanceOf(DomainBadRequestException.class);
        verifyNoInteractions(reviews, portal, transactions);
    }
    @Test void rejectionRequiresReasonAndDoesNotRequireSafeScan() {
        ready(1);
        assertThatThrownBy(() -> service.process(new BatchReviewRequest(List.of(1L), BatchReviewRequest.Action.REJECT, " "), "admin", null, false)).isInstanceOf(DomainBadRequestException.class);
        var result = service.process(new BatchReviewRequest(List.of(1L), BatchReviewRequest.Action.REJECT, " fix "), "admin", null, false);
        assertThat(result.items().getFirst().outcome()).isEqualTo("REJECTED");
        verify(portal).rejectReview(1L,"fix","admin",Map.of(),null);
        verifyNoInteractions(audits);
    }
    @Test void normalMemberCannotUseBatchToGainReviewPermission() {
        ready(1); when(rbac.getUserRoleCodes("admin")).thenReturn(Set.of());
        when(members.findByNamespaceIdAndUserId(10L,"admin")).thenReturn(Optional.of(new NamespaceMember(10L,"admin",NamespaceRole.MEMBER)));
        assertThat(service.process(request(List.of(1L)),"admin",null,false).items().getFirst().reason()).isEqualTo("review.no_permission");
        verifyNoInteractions(portal);
        verify(skills,never()).findLockedById(any());
    }
}
