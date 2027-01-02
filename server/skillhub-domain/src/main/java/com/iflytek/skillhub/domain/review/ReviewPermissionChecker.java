package com.iflytek.skillhub.domain.review;

import com.iflytek.skillhub.domain.namespace.NamespaceRole;
import com.iflytek.skillhub.domain.namespace.NamespaceType;
import com.iflytek.skillhub.domain.skill.Skill;
import org.springframework.stereotype.Component;

import java.util.Map;
import java.util.Set;

/**
 * Checks review permissions and access to historical promotion records.
 */
@Component
public class ReviewPermissionChecker {

    public boolean canSubmitReview(Long namespaceId,
                                   Map<Long, NamespaceRole> userNamespaceRoles) {
        NamespaceRole role = userNamespaceRoles.get(namespaceId);
        return role == NamespaceRole.OWNER
                || role == NamespaceRole.ADMIN
                || role == NamespaceRole.MEMBER;
    }

    public boolean canReview(ReviewTask task,
                             String userId,
                             NamespaceType namespaceType,
                             Map<Long, NamespaceRole> userNamespaceRoles,
                             Set<String> platformRoles) {
        if (task.getSubmittedBy().equals(userId)) {
            return platformRoles.contains("SUPER_ADMIN")
                    || canSelfReviewNamespace(task.getNamespaceId(), namespaceType, userNamespaceRoles);
        }
        return canReviewNamespace(task.getNamespaceId(), namespaceType, userNamespaceRoles, platformRoles);
    }

    public boolean canSubmitForReview(Skill skill,
                                      String userId,
                                      Map<Long, NamespaceRole> userNamespaceRoles,
                                      Set<String> platformRoles) {
        if (userId != null) {
            if (skill.isNamespaceOwned()) {
                // A recorded maintainer must still belong to the namespace to submit a review.
                if (userId.equals(skill.getMaintainerId())
                        && userNamespaceRoles.containsKey(skill.getNamespaceId())) {
                    return true;
                }
            } else if (userId.equals(skill.getOwnerId())) {
                return true;
            }
        }
        if (hasPlatformReviewRole(platformRoles)) {
            return true;
        }

        NamespaceRole role = userNamespaceRoles.get(skill.getNamespaceId());
        return role == NamespaceRole.ADMIN || role == NamespaceRole.OWNER;
    }

    public boolean canViewReview(ReviewTask task,
                                 String userId,
                                 NamespaceType namespaceType,
                                 Map<Long, NamespaceRole> userNamespaceRoles,
                                 Set<String> platformRoles) {
        // Submitting a Skill does not outlast TEAM membership: a departed submitter reads the task only through
        // other authority. Suite reviews keep their existing submitter rule.
        boolean skillSubject = task.getSubjectType() != ReviewSubjectType.SUITE_VERSION;
        if (task.getSubmittedBy().equals(userId)
                && (!skillSubject || namespaceType != NamespaceType.TEAM
                        || userNamespaceRoles.containsKey(task.getNamespaceId()))) {
            return true;
        }
        return canReview(task, userId, namespaceType, userNamespaceRoles, platformRoles);
    }

    public boolean canReviewNamespace(Long namespaceId,
                                      NamespaceType namespaceType,
                                      Map<Long, NamespaceRole> userNamespaceRoles,
                                      Set<String> platformRoles) {
        if (hasPlatformReviewRole(platformRoles)) {
            return true;
        }
        if (namespaceType != NamespaceType.TEAM) {
            return false;
        }

        NamespaceRole role = userNamespaceRoles.get(namespaceId);
        return role == NamespaceRole.OWNER || role == NamespaceRole.ADMIN;
    }

    public boolean canManageNamespaceReviews(Long namespaceId,
                                             NamespaceType namespaceType,
                                             Map<Long, NamespaceRole> userNamespaceRoles,
                                             Set<String> platformRoles) {
        return canReviewNamespace(namespaceId, namespaceType, userNamespaceRoles, platformRoles);
    }

    public boolean canReadReview(ReviewTask task,
                                 String userId,
                                 NamespaceType namespaceType,
                                 Map<Long, NamespaceRole> userNamespaceRoles,
                                 Set<String> platformRoles) {
        return canViewReview(task, userId, namespaceType, userNamespaceRoles, platformRoles);
    }

    public boolean canViewPromotion(PromotionRequest request,
                                    String userId,
                                    Set<String> platformRoles) {
        return request.getSubmittedBy().equals(userId) || hasPlatformReviewRole(platformRoles);
    }

    public boolean canReadPromotion(PromotionRequest request,
                                    String userId,
                                    Set<String> platformRoles) {
        return canViewPromotion(request, userId, platformRoles);
    }

    private boolean hasPlatformReviewRole(Set<String> platformRoles) {
        return platformRoles.contains("SKILL_ADMIN")
                || platformRoles.contains("SUPER_ADMIN");
    }

    private boolean canSelfReviewNamespace(Long namespaceId,
                                           NamespaceType namespaceType,
                                           Map<Long, NamespaceRole> userNamespaceRoles) {
        if (namespaceType != NamespaceType.TEAM) {
            return false;
        }

        NamespaceRole role = userNamespaceRoles.get(namespaceId);
        return role == NamespaceRole.OWNER || role == NamespaceRole.ADMIN;
    }
}
