package com.iflytek.skillhub.domain.skill.handover;

import com.iflytek.skillhub.domain.namespace.Namespace;
import com.iflytek.skillhub.domain.namespace.NamespaceRepository;
import com.iflytek.skillhub.domain.namespace.NamespaceType;
import com.iflytek.skillhub.domain.review.PromotionRevocationRequestRepository;
import com.iflytek.skillhub.domain.review.ReviewTask;
import com.iflytek.skillhub.domain.review.ReviewTaskRepository;
import com.iflytek.skillhub.domain.review.ReviewTaskStatus;
import com.iflytek.skillhub.domain.shared.exception.DomainConflictException;
import com.iflytek.skillhub.domain.skill.Skill;
import com.iflytek.skillhub.domain.skill.SkillRepository;
import com.iflytek.skillhub.domain.skill.SkillVersionRepository;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

class PersonalSkillTransferPolicyTest {
    private final SkillRepository skills = mock(SkillRepository.class);
    private final NamespaceRepository namespaces = mock(NamespaceRepository.class);
    private final ReviewTaskRepository reviews = mock(ReviewTaskRepository.class);
    private final PromotionRevocationRequestRepository revocations = mock(PromotionRevocationRequestRepository.class);
    private final PersonalSkillTransferPolicy policy = new PersonalSkillTransferPolicy(skills, namespaces,
            mock(SkillVersionRepository.class), reviews, revocations);
    private final Namespace team = new Namespace("team", "Team", "alice");
    private final Skill source = asset(1L, 10L);

    @Test
    void pendingAvatarBlocksTransfer() {
        when(source.getPendingAvatarId()).thenReturn(10L);
        assertBlocked("error.skill.transfer.pending");
    }

    @Test
    void skillScopedReviewBlocksTransferEvenWithoutPendingVersions() {
        when(reviews.findBySkillIdAndStatus(1L, ReviewTaskStatus.PENDING)).thenReturn(List.of(mock(ReviewTask.class)));
        assertBlocked("error.skill.transfer.pending");
    }

    @Test
    void ordinarySkillTransfersAlone() {
        assertEquals(List.of(new PersonalSkillTransferPolicy.Target(source, "team")),
                policy.lockAndValidate(source, team, "bob"));
    }

    @Test
    void existingCopyTransfersWithItsSource() {
        Skill copy = linkCopy();
        assertEquals(List.of(new PersonalSkillTransferPolicy.Target(source, "team"),
                        new PersonalSkillTransferPolicy.Target(copy, "global")),
                policy.lockAndValidate(source, team, "bob"));
    }

    @Test
    void pendingRevocationOnGlobalCopyBlocksTheSource() {
        linkCopy();
        when(revocations.existsByTargetSkillIdAndStatus(2L, ReviewTaskStatus.PENDING)).thenReturn(true);
        assertBlocked("error.skill.transfer.pending");
    }

    @Test
    void cannotTransferACopyOwnedBySomeoneElse() {
        Skill copy = linkCopy();
        when(copy.getOwnerId()).thenReturn("other");
        assertBlocked("error.skill.transfer.copy");
    }

    @Test
    void recipientNameConflictInSourceNamespaceBlocksTransfer() {
        when(skills.findByNamespaceIdAndSlugAndOwnerId(10L, "demo", "bob")).thenReturn(Optional.of(mock(Skill.class)));
        assertBlocked("error.skill.transfer.sameSlug");
    }

    private void assertBlocked(String code) {
        DomainConflictException error = assertThrows(DomainConflictException.class,
                () -> policy.lockAndValidate(source, team, "bob"));
        assertEquals(code, error.messageCode());
    }

    private Skill linkCopy() {
        Namespace global = new Namespace("global", "Global", "alice");
        global.setType(NamespaceType.GLOBAL);
        Skill copy = asset(2L, 20L);
        when(skills.findLockedBySourceSkillId(1L)).thenReturn(List.of(copy));
        when(namespaces.findById(20L)).thenReturn(Optional.of(global));
        return copy;
    }

    private static Skill asset(long id, long namespaceId) {
        Skill skill = mock(Skill.class);
        when(skill.getId()).thenReturn(id);
        when(skill.getNamespaceId()).thenReturn(namespaceId);
        when(skill.getSlug()).thenReturn("demo");
        when(skill.getOwnerId()).thenReturn("alice");
        when(skill.getPendingAvatarId()).thenReturn(null);
        return skill;
    }
}
