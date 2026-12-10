package com.iflytek.skillhub.service;

import com.iflytek.skillhub.domain.namespace.NamespaceRole;
import com.iflytek.skillhub.domain.shared.exception.DomainBadRequestException;
import com.iflytek.skillhub.domain.shared.exception.DomainForbiddenException;
import com.iflytek.skillhub.domain.shared.exception.DomainNotFoundException;
import com.iflytek.skillhub.domain.skill.*;
import com.iflytek.skillhub.domain.social.SkillLikeRepository;
import com.iflytek.skillhub.dto.*;
import com.iflytek.skillhub.repository.SkillLikeQueryRepository;
import java.util.Map;
import java.util.Set;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SkillLikeAppService {
    private final SkillRepository skills;
    private final SkillVersionRepository versions;
    private final VisibilityChecker visibility;
    private final SkillLikeRepository likes;
    private final SkillLikeQueryRepository query;

    public SkillLikeAppService(SkillRepository skills, SkillVersionRepository versions,
            VisibilityChecker visibility, SkillLikeRepository likes, SkillLikeQueryRepository query) {
        this.skills = skills;
        this.versions = versions;
        this.visibility = visibility;
        this.likes = likes;
        this.query = query;
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public SkillLikeSummaryResponse summary(Long skillId, String userId, Map<Long, NamespaceRole> roles, Set<String> platformRoles) {
        requireAccess(skillId, userId, roles, platformRoles);
        var recent = query.list(skillId, PageRequest.of(0, 5), userId);
        return new SkillLikeSummaryResponse(recent.getTotalElements(),
                userId != null && likes.existsBySkillIdAndUserId(skillId, userId), recent.getContent());
    }

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public PageResponse<SkillLikeUserResponse> list(Long skillId, String userId,
            Map<Long, NamespaceRole> roles, Set<String> platformRoles, int page, int size) {
        requireAccess(skillId, userId, roles, platformRoles);
        if (page < 0 || size < 1 || size > 100) throw new DomainBadRequestException("error.skillLike.invalidPage");
        return PageResponse.from(query.list(skillId, PageRequest.of(page, size), userId));
    }

    @Transactional
    public void like(Long skillId, String userId, Map<Long, NamespaceRole> roles, Set<String> platformRoles) {
        Skill skill = requireAccess(skillId, userId, roles, platformRoles);
        boolean published = skill.getLatestVersionId() != null && versions.findById(skill.getLatestVersionId())
                .map(version -> version.getStatus() == SkillVersionStatus.PUBLISHED).orElse(false);
        if (skill.getStatus() != SkillStatus.ACTIVE || !published) {
            throw new DomainBadRequestException("error.skillLike.notInteractable");
        }
        likes.insertIfAbsent(skillId, userId);
    }

    @Transactional
    public void unlike(Long skillId, String userId) {
        // Like bookmarks, users may withdraw their own reaction after losing visibility.
        likes.deleteForUser(skillId, userId);
    }

    private Skill requireAccess(Long skillId, String userId, Map<Long, NamespaceRole> roles, Set<String> platformRoles) {
        Skill skill = skills.findById(skillId).orElseThrow(() -> new DomainNotFoundException("skill.not_found", skillId));
        if (!visibility.canAccess(skill, userId, roles != null ? roles : Map.of(),
                platformRoles != null ? platformRoles : Set.of())) {
            throw new DomainForbiddenException("error.skill.access.denied", skill.getSlug());
        }
        return skill;
    }
}
