package com.iflytek.skillhub.domain.skill.handover;

import com.iflytek.skillhub.domain.namespace.Namespace;
import com.iflytek.skillhub.domain.namespace.NamespaceRepository;
import com.iflytek.skillhub.domain.namespace.NamespaceStatus;
import com.iflytek.skillhub.domain.namespace.NamespaceType;
import com.iflytek.skillhub.domain.review.PromotionRequestRepository;
import com.iflytek.skillhub.domain.review.PromotionRevocationRequestRepository;
import com.iflytek.skillhub.domain.review.ReviewTaskRepository;
import com.iflytek.skillhub.domain.review.ReviewTaskStatus;
import com.iflytek.skillhub.domain.shared.exception.DomainConflictException;
import com.iflytek.skillhub.domain.skill.Skill;
import com.iflytek.skillhub.domain.skill.SkillRepository;
import com.iflytek.skillhub.domain.skill.SkillVersionRepository;
import com.iflytek.skillhub.domain.skill.SkillVersionStatus;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Component;

/** Checks the whole promotion chain before changing any owner. The caller holds the source lock. */
@Component
public class PersonalSkillTransferPolicy {
    private final SkillRepository skills;
    private final NamespaceRepository namespaces;
    private final SkillVersionRepository versions;
    private final ReviewTaskRepository reviews;
    private final PromotionRequestRepository promotions;
    private final PromotionRevocationRequestRepository revocations;

    public PersonalSkillTransferPolicy(SkillRepository skills, NamespaceRepository namespaces,
            SkillVersionRepository versions, ReviewTaskRepository reviews,
            PromotionRequestRepository promotions, PromotionRevocationRequestRepository revocations) {
        this.skills = skills;
        this.namespaces = namespaces;
        this.versions = versions;
        this.reviews = reviews;
        this.promotions = promotions;
        this.revocations = revocations;
    }

    List<Target> lockAndValidate(Skill source, Namespace namespace, String recipient) {
        List<Target> targets = new ArrayList<>();
        targets.add(new Target(source, namespace.getSlug()));
        for (Skill copy : skills.findLockedBySourceSkillId(source.getId())) {
            Namespace global = namespaces.findById(copy.getNamespaceId())
                    .orElseThrow(() -> new DomainConflictException("error.skill.transfer.copy"));
            if (global.getType() != NamespaceType.GLOBAL || global.getStatus() != NamespaceStatus.ACTIVE
                    || copy.isNamespaceOwned() || copy.isGithubSyncManaged()
                    || !source.getOwnerId().equals(copy.getOwnerId()) || !source.getSlug().equals(copy.getSlug())) {
                throw new DomainConflictException("error.skill.transfer.copy");
            }
            targets.add(new Target(copy, global.getSlug()));
        }
        for (Target target : targets) {
            Skill skill = target.skill();
            Long id = skill.getId();
            if (skill.getPendingAvatarId() != null
                    || !reviews.findBySkillIdAndStatus(id, ReviewTaskStatus.PENDING).isEmpty()
                    || !versions.findBySkillIdAndStatus(id, SkillVersionStatus.SCANNING).isEmpty()
                    || !versions.findBySkillIdAndStatus(id, SkillVersionStatus.PENDING_REVIEW).isEmpty()
                    || promotions.findBySourceSkillIdAndStatus(id, ReviewTaskStatus.PENDING).isPresent()
                    || revocations.existsByTargetSkillIdAndStatus(id, ReviewTaskStatus.PENDING)) {
                throw new DomainConflictException("error.skill.transfer.pending", target.namespaceSlug(), skill.getSlug());
            }
            // The unique constraint also covers archived, hidden and unpublished records.
            if (skills.findByNamespaceIdAndSlugAndOwnerId(skill.getNamespaceId(), skill.getSlug(), recipient).isPresent()) {
                throw target.conflict();
            }
        }
        return targets;
    }

    record Target(Skill skill, String namespaceSlug) {
        DomainConflictException conflict() {
            return new DomainConflictException("error.skill.transfer.sameSlug", namespaceSlug, skill.getSlug());
        }
    }
}
