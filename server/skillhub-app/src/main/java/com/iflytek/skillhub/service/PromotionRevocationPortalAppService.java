package com.iflytek.skillhub.service;

import com.iflytek.skillhub.auth.rbac.RbacService;
import com.iflytek.skillhub.domain.namespace.NamespaceRole;
import com.iflytek.skillhub.domain.review.PromotionRevocationRequest;
import com.iflytek.skillhub.domain.review.PromotionRevocationRequestRepository;
import com.iflytek.skillhub.domain.review.ReviewTaskStatus;
import com.iflytek.skillhub.domain.shared.exception.DomainBadRequestException;
import com.iflytek.skillhub.domain.shared.exception.DomainForbiddenException;
import com.iflytek.skillhub.domain.shared.exception.DomainNotFoundException;
import com.iflytek.skillhub.domain.skill.Skill;
import com.iflytek.skillhub.domain.skill.SkillOwnerAccessPolicy;
import com.iflytek.skillhub.domain.skill.SkillRepository;
import com.iflytek.skillhub.dto.PageResponse;
import com.iflytek.skillhub.dto.PromotionRevocationResponse;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;

/** Read-only access to historical revocation requests. */
@Service
public class PromotionRevocationPortalAppService {
    private final PromotionRevocationRequestRepository revocationRepository;
    private final SkillRepository skillRepository;
    private final RbacService rbacService;
    private final SkillOwnerAccessPolicy ownerAccess;

    public PromotionRevocationPortalAppService(PromotionRevocationRequestRepository revocationRepository,
                                               SkillRepository skillRepository, RbacService rbacService,
                                               SkillOwnerAccessPolicy ownerAccess) {
        this.revocationRepository = revocationRepository;
        this.skillRepository = skillRepository;
        this.rbacService = rbacService;
        this.ownerAccess = ownerAccess;
    }

    public PromotionRevocationResponse get(Long requestId, String userId,
                                           Map<Long, NamespaceRole> namespaceRoles) {
        PromotionRevocationRequest request = revocationRepository.findById(requestId)
                .orElseThrow(() -> new DomainNotFoundException("promotion.revocation.not_found", requestId));
        requireRead(request, userId, namespaceRoles);
        return PromotionRevocationResponse.from(request);
    }

    public List<PromotionRevocationResponse> history(Long sourceSkillId, String userId,
                                                     Map<Long, NamespaceRole> namespaceRoles) {
        requireReadSource(sourceSkillId, userId, namespaceRoles);
        return revocationRepository.findBySourceSkillIdOrderBySubmittedAtDesc(sourceSkillId).stream()
                .map(PromotionRevocationResponse::from).toList();
    }

    public List<PromotionRevocationResponse> pending(String userId) {
        requirePlatformAdmin(userId);
        return List.of();
    }

    public PageResponse<PromotionRevocationResponse> reviewedHistory(String userId, int page, int size) {
        requirePlatformAdmin(userId);
        if (page < 0 || size < 1 || size > 100) {
            throw new DomainBadRequestException("promotion.revocation.page_invalid");
        }
        return PageResponse.from(revocationRepository.findByStatusIn(
                List.of(ReviewTaskStatus.APPROVED, ReviewTaskStatus.REJECTED),
                PageRequest.of(page, size, Sort.by(Sort.Order.desc("reviewedAt"), Sort.Order.desc("id")))
        ).map(PromotionRevocationResponse::from));
    }

    private void requireRead(PromotionRevocationRequest request, String userId,
                             Map<Long, NamespaceRole> namespaceRoles) {
        if (request.getSubmittedBy().equals(userId) || isPlatformAdmin(platformRoles(userId))) {
            return;
        }
        NamespaceRole role = roles(namespaceRoles).get(request.getSourceNamespaceId());
        if (role != NamespaceRole.OWNER && role != NamespaceRole.ADMIN) {
            throw new DomainForbiddenException("promotion.revocation.read_no_permission");
        }
    }

    private void requireReadSource(Long sourceSkillId, String userId,
                                   Map<Long, NamespaceRole> namespaceRoles) {
        if (isPlatformAdmin(platformRoles(userId))) {
            return;
        }
        Skill skill = skillRepository.findById(sourceSkillId)
                .orElseThrow(() -> new DomainNotFoundException("skill.not_found", sourceSkillId));
        NamespaceRole role = roles(namespaceRoles).get(skill.getNamespaceId());
        // Responsibility, not the historical owner id: a completed handover records the new
        // responsible user as maintainer and leaves ownerId null.
        if (!ownerAccess.isResponsible(skill, userId)
                && role != NamespaceRole.OWNER && role != NamespaceRole.ADMIN) {
            throw new DomainForbiddenException("promotion.revocation.read_no_permission");
        }
    }

    private void requirePlatformAdmin(String userId) {
        if (!isPlatformAdmin(platformRoles(userId))) {
            throw new DomainForbiddenException("promotion.revocation.review_no_permission");
        }
    }

    private boolean isPlatformAdmin(Set<String> roles) {
        return roles.contains("SKILL_ADMIN") || roles.contains("SUPER_ADMIN");
    }

    private Set<String> platformRoles(String userId) { return rbacService.getUserRoleCodes(userId); }
    private Map<Long, NamespaceRole> roles(Map<Long, NamespaceRole> roles) {
        return roles != null ? roles : Map.of();
    }
}
