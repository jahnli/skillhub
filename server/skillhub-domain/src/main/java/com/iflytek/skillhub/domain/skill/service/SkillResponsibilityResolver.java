package com.iflytek.skillhub.domain.skill.service;

import com.iflytek.skillhub.domain.namespace.Namespace;
import com.iflytek.skillhub.domain.namespace.NamespaceAccessService;
import com.iflytek.skillhub.domain.namespace.NamespaceRepository;
import com.iflytek.skillhub.domain.namespace.NamespaceType;
import com.iflytek.skillhub.domain.skill.Skill;
import com.iflytek.skillhub.domain.skill.conversion.SkillOwnershipConversionService;
import org.springframework.stereotype.Service;

import java.util.Optional;

/**
 * Resolves who is responsible for a Skill (REQ-OM-04, REQ-OM-05).
 *
 * <p>The responsible user is the owner of a user-owned Skill, or the maintainer of a
 * namespace-owned Skill. Namespace ownership itself
 * grants no individual responsibility.
 *
 * <p>Two views are offered on purpose: {@link #responsibleUser} applies the membership rule for
 * authorization, while {@link #recordedResponsibleUser} keeps the stored relationship for display
 * and attribution, so a maintainer who left is still shown but loses management rights.
 */
@Service
public class SkillResponsibilityResolver {

    private final NamespaceRepository namespaceRepository;
    private final NamespaceAccessService namespaceAccessService;
    private final SkillOwnershipConversionService conversionService;

    public SkillResponsibilityResolver(NamespaceRepository namespaceRepository,
                                       NamespaceAccessService namespaceAccessService,
                                       SkillOwnershipConversionService conversionService) {
        this.namespaceRepository = namespaceRepository;
        this.namespaceAccessService = namespaceAccessService;
        this.conversionService = conversionService;
    }

    /** Whether {@code userId} is the responsible user and still allowed to act (REQ-OM-04). */
    public boolean isResponsible(Skill skill, String userId) {
        return userId != null && responsibleUser(skill).filter(userId::equals).isPresent();
    }

    /**
     * Effective responsible user, after applying the
     * membership rule for TEAM namespaces.
     */
    public Optional<String> responsibleUser(Skill skill) {
        Optional<String> recorded = recordedResponsibleUser(skill);
        if (recorded.isEmpty() || !requiresMembership(skill)) {
            return recorded;
        }
        return recorded.filter(userId ->
                        namespaceAccessService.isMember(skill.getNamespaceId(), userId))
                // REQ-DEP-09: a recorded removal restricts the responsibility it took away until
                // that responsibility changes, so a rejoin alone does not restore it.
                .filter(userId -> !conversionService.isRestricted(skill, userId));
    }

    /**
     * Stored responsible user: the owner for a
     * user-owned Skill, the maintainer for a namespace-owned one, empty when it has none.
     */
    public Optional<String> recordedResponsibleUser(Skill skill) {
        return skill.isNamespaceOwned()
                ? Optional.ofNullable(skill.getMaintainerId())
                : Optional.ofNullable(skill.getOwnerId());
    }

    private boolean requiresMembership(Skill skill) {
        return namespaceRepository.findById(skill.getNamespaceId())
                .map(Namespace::getType)
                .map(type -> type == NamespaceType.TEAM)
                .orElse(false);
    }
}
