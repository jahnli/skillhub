package com.iflytek.skillhub.domain.review;

import com.iflytek.skillhub.domain.skill.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class PromotionServiceTest {

    @Mock private PromotionRequestRepository promotionRequestRepository;
    @Mock private SkillRepository skillRepository;
    @Mock private SkillVersionRepository skillVersionRepository;
    @Mock private ReviewPermissionChecker permissionChecker;
    @Mock private SkillOwnerAccessPolicy ownerAccess;

    private PromotionService promotionService;

    private static final Long SOURCE_SKILL_ID = 10L;
    private static final Long SOURCE_VERSION_ID = 20L;
    private static final Long TARGET_NAMESPACE_ID = 30L;
    private static final String USER_ID = "user-100";
    private static final Long NEW_SKILL_ID = 50L;
    private static final Long NEW_VERSION_ID = 60L;

    @BeforeEach
    void setUp() {
        promotionService = new PromotionService(ownerAccess, promotionRequestRepository, skillRepository,
                skillVersionRepository, permissionChecker);
    }

    private static void setField(Object target, String fieldName, Object value) {
        try {
            java.lang.reflect.Field field = target.getClass().getDeclaredField(fieldName);
            field.setAccessible(true);
            field.set(target, value);
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }

    private Skill createSourceSkill() {
        Skill skill = new Skill(5L, "my-skill", USER_ID, SkillVisibility.NAMESPACE_ONLY);
        setField(skill, "id", SOURCE_SKILL_ID);
        skill.setDisplayName("My Skill");
        skill.setSummary("A test skill");
        return skill;
    }

    private Skill linkedTarget() {
        Skill target = new Skill(TARGET_NAMESPACE_ID, "my-skill", USER_ID, SkillVisibility.PUBLIC);
        setField(target, "id", NEW_SKILL_ID);
        target.setSourceSkillId(SOURCE_SKILL_ID);
        return target;
    }

    private PromotionRequest initialLink() {
        PromotionRequest initial = new PromotionRequest(SOURCE_SKILL_ID, SOURCE_VERSION_ID, TARGET_NAMESPACE_ID, USER_ID);
        initial.setStatus(ReviewTaskStatus.APPROVED);
        initial.setTargetSkillId(NEW_SKILL_ID);
        return initial;
    }

    @Test
    void sourceStateAllowsTheMaintainerOfAHandedOverSkill() {
        Skill source = createSourceSkill();
        source.convertToNamespaceOwned(USER_ID);
        when(skillRepository.findById(SOURCE_SKILL_ID)).thenReturn(Optional.of(source));
        when(ownerAccess.isResponsible(source, USER_ID, Set.of())).thenReturn(true);

        PromotionState state = promotionService.getSourceState(SOURCE_SKILL_ID, USER_ID,
                Map.of(), Set.of());

        assertEquals("INITIAL", state.requestKind());
        verify(permissionChecker, never()).canSubmitForReview(any(), any(), any(), any());
    }

    @Test
    void sourceStateKeepsLinkedTargetVisibleWhenArchivedAndHidden() {
        Skill source = createSourceSkill();
        Skill target = linkedTarget();
        target.setStatus(SkillStatus.ARCHIVED);
        target.setHidden(true);
        target.setLatestVersionId(NEW_VERSION_ID);
        SkillVersion latest = new SkillVersion(NEW_SKILL_ID, "2.0.0", USER_ID);
        setField(latest, "id", NEW_VERSION_ID);
        when(skillRepository.findById(SOURCE_SKILL_ID)).thenReturn(Optional.of(source));
        when(permissionChecker.canSubmitForReview(source, USER_ID, Map.of(), Set.of()))
                .thenReturn(true);
        when(promotionRequestRepository.findActiveInitialBySourceSkillId(SOURCE_SKILL_ID))
                .thenReturn(Optional.of(initialLink()));
        when(skillRepository.findById(NEW_SKILL_ID)).thenReturn(Optional.of(target));
        when(skillVersionRepository.findById(NEW_VERSION_ID)).thenReturn(Optional.of(latest));

        PromotionState state = promotionService.getSourceState(SOURCE_SKILL_ID, USER_ID,
                Map.of(), Set.of());

        assertEquals("UPDATE", state.requestKind());
        assertEquals(NEW_SKILL_ID, state.targetSkillId());
        assertEquals("2.0.0", state.targetCurrentVersion());
    }
}
