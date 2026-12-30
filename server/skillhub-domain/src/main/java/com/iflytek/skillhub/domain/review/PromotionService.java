package com.iflytek.skillhub.domain.review;

import com.iflytek.skillhub.domain.namespace.NamespaceRole;
import com.iflytek.skillhub.domain.shared.exception.DomainBadRequestException;
import com.iflytek.skillhub.domain.shared.exception.DomainForbiddenException;
import com.iflytek.skillhub.domain.shared.exception.DomainNotFoundException;
import com.iflytek.skillhub.domain.skill.Skill;
import com.iflytek.skillhub.domain.skill.SkillOwnerAccessPolicy;
import com.iflytek.skillhub.domain.skill.SkillRepository;
import com.iflytek.skillhub.domain.skill.SkillVersion;
import com.iflytek.skillhub.domain.skill.SkillVersionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.Objects;
import java.util.Set;

/** Read access to historical requests and existing global copies. */
@Service
public class PromotionService {
    private final SkillOwnerAccessPolicy ownerAccess;
    private final PromotionRequestRepository promotionRequestRepository;
    private final SkillRepository skillRepository;
    private final SkillVersionRepository skillVersionRepository;
    private final ReviewPermissionChecker permissionChecker;

    public PromotionService(SkillOwnerAccessPolicy ownerAccess,
                            PromotionRequestRepository promotionRequestRepository,
                            SkillRepository skillRepository,
                            SkillVersionRepository skillVersionRepository,
                            ReviewPermissionChecker permissionChecker) {
        this.ownerAccess = ownerAccess;
        this.promotionRequestRepository = promotionRequestRepository;
        this.skillRepository = skillRepository;
        this.skillVersionRepository = skillVersionRepository;
        this.permissionChecker = permissionChecker;
    }

    public boolean canViewPromotion(PromotionRequest request, String userId, Set<String> platformRoles) {
        return permissionChecker.canViewPromotion(request, userId, platformRoles);
    }

    @Transactional(readOnly = true)
    public PromotionState getSourceState(Long sourceSkillId, String userId,
                                         Map<Long, NamespaceRole> userNamespaceRoles,
                                         Set<String> platformRoles) {
        Skill source = skillRepository.findById(sourceSkillId)
                .orElseThrow(() -> new DomainNotFoundException("skill.not_found", sourceSkillId));
        // Keep existing copies accessible to the current maintainer after a handover.
        if (!ownerAccess.isResponsible(source, userId, platformRoles)
                && !permissionChecker.canSubmitForReview(source, userId, userNamespaceRoles, platformRoles)) {
            throw new DomainForbiddenException("promotion.no_permission");
        }
        PromotionRequest pending = promotionRequestRepository
                .findBySourceSkillIdAndStatus(sourceSkillId, ReviewTaskStatus.PENDING).orElse(null);
        PromotionRequest initial = promotionRequestRepository.findActiveInitialBySourceSkillId(sourceSkillId)
                .orElse(null);
        if (initial == null) {
            return new PromotionState(pending != null ? "PENDING" : "INITIAL", null, null,
                    pending != null ? pending.getId() : null);
        }
        Skill target = skillRepository.findById(initial.getTargetSkillId())
                .orElseThrow(() -> new DomainBadRequestException("promotion.target_inactive", sourceSkillId));
        if (!source.getId().equals(target.getSourceSkillId())
                || !Objects.equals(source.getOwnerId(), target.getOwnerId())
                || !initial.getTargetNamespaceId().equals(target.getNamespaceId())) {
            throw new DomainBadRequestException("promotion.target_inactive", sourceSkillId);
        }
        String currentVersion = target.getLatestVersionId() == null ? null : skillVersionRepository
                .findById(target.getLatestVersionId()).map(SkillVersion::getVersion).orElse(null);
        return new PromotionState(pending != null ? "PENDING" : "UPDATE", target.getId(),
                currentVersion, pending != null ? pending.getId() : null);
    }
}
