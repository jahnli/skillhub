package com.iflytek.skillhub.domain.skill.handover;

import com.iflytek.skillhub.domain.namespace.Namespace;
import com.iflytek.skillhub.domain.review.ReviewTaskRepository;
import com.iflytek.skillhub.domain.review.ReviewTaskStatus;
import com.iflytek.skillhub.domain.shared.exception.DomainConflictException;
import com.iflytek.skillhub.domain.skill.Skill;
import com.iflytek.skillhub.domain.skill.SkillRepository;
import com.iflytek.skillhub.domain.skill.SkillVersionRepository;
import com.iflytek.skillhub.domain.skill.SkillVersionStatus;
import org.springframework.stereotype.Component;

/** The caller holds the lock on the skill being transferred. */
@Component
public class PersonalSkillTransferPolicy {
    private final SkillRepository skills;
    private final SkillVersionRepository versions;
    private final ReviewTaskRepository reviews;

    public PersonalSkillTransferPolicy(SkillRepository skills, SkillVersionRepository versions,
                                       ReviewTaskRepository reviews) {
        this.skills = skills;
        this.versions = versions;
        this.reviews = reviews;
    }

    void validate(Skill skill, Namespace namespace, String recipient) {
        Long id = skill.getId();
        if (skill.getPendingAvatarId() != null
                || !reviews.findBySkillIdAndStatus(id, ReviewTaskStatus.PENDING).isEmpty()
                || !versions.findBySkillIdAndStatus(id, SkillVersionStatus.SCANNING).isEmpty()
                || !versions.findBySkillIdAndStatus(id, SkillVersionStatus.PENDING_REVIEW).isEmpty()) {
            throw new DomainConflictException("error.skill.transfer.pending", namespace.getSlug(), skill.getSlug());
        }
        // Archived, hidden and unpublished skills also reserve their name.
        if (skills.findByNamespaceIdAndSlugAndOwnerId(skill.getNamespaceId(), skill.getSlug(), recipient).isPresent()) {
            throw nameConflict(skill, namespace);
        }
    }

    static DomainConflictException nameConflict(Skill skill, Namespace namespace) {
        return new DomainConflictException("error.skill.transfer.sameSlug", namespace.getSlug(), skill.getSlug());
    }
}
