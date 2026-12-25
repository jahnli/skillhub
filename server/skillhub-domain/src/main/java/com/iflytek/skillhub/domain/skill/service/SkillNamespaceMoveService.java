package com.iflytek.skillhub.domain.skill.service;

import com.iflytek.skillhub.domain.event.SkillNamespaceChangedEvent;
import com.iflytek.skillhub.domain.namespace.*;
import com.iflytek.skillhub.domain.review.*;
import com.iflytek.skillhub.domain.shared.exception.*;
import com.iflytek.skillhub.domain.skill.*;
import com.iflytek.skillhub.domain.skill.handover.SkillHandoverKind;
import com.iflytek.skillhub.domain.skill.handover.SkillHandoverRequestRepository;
import java.util.Comparator;
import java.util.List;
import java.util.Set;
import java.util.stream.Collectors;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SkillNamespaceMoveService {
    private final NamespaceRepository namespaces;
    private final NamespaceMemberRepository members;
    private final SkillRepository skills;
    private final SkillVersionRepository versions;
    private final ReviewTaskRepository reviews;
    private final PromotionRequestRepository promotions;
    private final SkillHandoverRequestRepository handovers;
    private final SkillOwnerAccessPolicy ownership;
    private final ApplicationEventPublisher events;

    public SkillNamespaceMoveService(NamespaceRepository namespaces, NamespaceMemberRepository members,
            SkillRepository skills, SkillVersionRepository versions, ReviewTaskRepository reviews,
            PromotionRequestRepository promotions, SkillHandoverRequestRepository handovers,
            SkillOwnerAccessPolicy ownership, ApplicationEventPublisher events) {
        this.namespaces = namespaces;
        this.members = members;
        this.skills = skills;
        this.versions = versions;
        this.reviews = reviews;
        this.promotions = promotions;
        this.handovers = handovers;
        this.ownership = ownership;
        this.events = events;
    }

    @Transactional(readOnly = true)
    public List<Namespace> targets(Long skillId, String actor, boolean admin) {
        Skill skill = skills.findById(skillId).orElseThrow(() -> missingSkill(skillId));
        checkSource(skill, actor, admin);
        Namespace source = namespaces.findById(skill.getNamespaceId()).orElseThrow();
        checkMovable(skill, source);
        Set<Long> managed = managedTeams(actor, admin);
        Set<Long> responsibleMemberships = responsibleMemberships(skill);
        List<Namespace> candidates = admin ? namespaces.findAll() : namespaces.findByIdIn(List.copyOf(managed));
        return candidates.stream().filter(target -> !target.getId().equals(source.getId()))
                .filter(target -> accepts(target, skill, admin, managed, responsibleMemberships))
                .sorted(Comparator.comparing(Namespace::getSlug)).toList();
    }

    @Transactional
    public Skill move(Long skillId, String sourceSlug, String targetSlug, String actor, boolean admin) {
        Long sourceId = namespaceId(sourceSlug);
        Long targetId = namespaceId(targetSlug);
        if (targetId.equals(sourceId)) throw new DomainConflictException("error.skill.move.source");
        // Lock both coordinate spaces in a deterministic order, then resolve the Skill by stable ID.
        Namespace first = lock(Math.min(sourceId, targetId));
        Namespace second = lock(Math.max(sourceId, targetId));
        Namespace source = first.getId().equals(sourceId) ? first : second;
        Namespace target = first.getId().equals(targetId) ? first : second;
        Skill skill = skills.findLockedById(skillId).orElseThrow(() -> missingSkill(skillId));
        checkSource(skill, actor, admin);
        if (!sourceId.equals(skill.getNamespaceId())) throw new DomainConflictException("error.skill.move.source");
        checkMovable(skill, source);
        if (!accepts(target, skill, admin, managedTeams(actor, admin), responsibleMemberships(skill))) {
            throw new DomainForbiddenException("error.skill.move.target");
        }
        if (!skills.findByNamespaceIdAndSlug(targetId, skill.getSlug()).isEmpty()) {
            throw new DomainConflictException("error.skill.move.collision", targetSlug, skill.getSlug());
        }
        skill.moveToNamespace(targetId);
        skill.setUpdatedBy(actor);
        skills.save(skill);
        skills.flush();
        events.publishEvent(new SkillNamespaceChangedEvent(skillId));
        return skill;
    }

    private void checkSource(Skill skill, String actor, boolean admin) {
        if (!admin && (skill.isNamespaceOwned() || !ownership.isResponsible(skill, actor))) {
            throw new DomainForbiddenException("error.skill.access.denied", skill.getSlug());
        }
    }

    private void checkMovable(Skill skill, Namespace source) {
        Long id = skill.getId();
        if (source.getStatus() != NamespaceStatus.ACTIVE || skill.getStatus() != SkillStatus.ACTIVE || skill.isHidden()) {
            throw new DomainConflictException("error.skill.move.inactive");
        }
        if (skill.isGithubSyncManaged() || source.getType() == NamespaceType.CATALOG || skill.getSourceSkillId() != null
                || !skills.findBySourceSkillIdIn(List.of(id)).isEmpty()) {
            throw new DomainConflictException("error.skill.move.managed");
        }
        if (skill.getPendingAvatarId() != null || !reviews.findBySkillIdAndStatus(id, ReviewTaskStatus.PENDING).isEmpty()
                || !versions.findBySkillIdAndStatus(id, SkillVersionStatus.SCANNING).isEmpty()
                || !versions.findBySkillIdAndStatus(id, SkillVersionStatus.PENDING_REVIEW).isEmpty()
                || handovers.findPendingBySkillId(id).filter(request -> request.getKind() != SkillHandoverKind.TRANSFER).isPresent()
                || promotions.findBySourceSkillIdAndStatus(id, ReviewTaskStatus.PENDING).isPresent()) {
            throw new DomainConflictException("error.skill.move.pending");
        }
    }

    private Set<Long> managedTeams(String actor, boolean admin) {
        return admin ? Set.of() : members.findByUserId(actor).stream()
                .filter(m -> m.getRole() == NamespaceRole.OWNER || m.getRole() == NamespaceRole.ADMIN)
                .map(NamespaceMember::getNamespaceId).collect(Collectors.toSet());
    }

    private Set<Long> responsibleMemberships(Skill skill) {
        String responsible = skill.isNamespaceOwned() ? skill.getMaintainerId() : skill.getOwnerId();
        return responsible == null ? Set.of() : members.findByUserId(responsible).stream()
                .map(NamespaceMember::getNamespaceId).collect(Collectors.toSet());
    }

    private boolean accepts(Namespace target, Skill skill, boolean admin, Set<Long> managed, Set<Long> memberships) {
        if (target.getStatus() != NamespaceStatus.ACTIVE) return false;
        if (target.getType() == NamespaceType.GLOBAL) return admin && !skill.isNamespaceOwned();
        return target.getType() == NamespaceType.TEAM && (admin || managed.contains(target.getId()))
                && (memberships.contains(target.getId()) || skill.isNamespaceOwned() && skill.getMaintainerId() == null);
    }

    private Namespace lock(Long id) {
        return namespaces.findLockedById(id).orElseThrow(() -> new DomainNotFoundException("error.namespace.slug.notFound", id));
    }

    private Long namespaceId(String slug) {
        return namespaces.findIdBySlug(slug).orElseThrow(() -> new DomainNotFoundException("error.namespace.slug.notFound", slug));
    }

    private DomainNotFoundException missingSkill(Long id) {
        return new DomainNotFoundException("error.skill.notFound", id);
    }
}
