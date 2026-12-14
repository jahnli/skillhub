package com.iflytek.skillhub.repository;

import com.iflytek.skillhub.domain.review.ReviewTaskStatus;
import com.iflytek.skillhub.domain.skill.SkillVersionStatus;
import com.iflytek.skillhub.dto.AdminUserStatisticsResponse;
import jakarta.persistence.EntityManager;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Repository;

/**
 * Page-scoped management projection. Independent grouped queries avoid multiplying downloads or
 * social counts through version/interaction joins. Query count is fixed, never per-user.
 */
@Repository
public class AdminUserStatisticsQueryRepository {
    private final EntityManager entities;

    public AdminUserStatisticsQueryRepository(EntityManager entities) {
        this.entities = entities;
    }

    public Map<String, AdminUserStatisticsResponse> summarize(List<String> userIds, Instant asOf) {
        if (userIds.isEmpty()) return Map.of();

        var published = counts("""
                SELECT s.ownerId, COUNT(s) FROM Skill s
                WHERE s.ownerId IN :userIds AND EXISTS
                    (SELECT v.id FROM SkillVersion v WHERE v.skillId = s.id AND v.status = :published)
                GROUP BY s.ownerId
                """, userIds, Map.of("published", SkillVersionStatus.PUBLISHED));
        var downloads = counts("""
                SELECT s.ownerId, SUM(s.downloadCount) FROM Skill s
                WHERE s.ownerId IN :userIds GROUP BY s.ownerId
                """, userIds, Map.of());
        var likes = counts("""
                SELECT s.ownerId, COUNT(l) FROM Skill s, SkillLike l
                WHERE s.ownerId IN :userIds AND l.skillId = s.id GROUP BY s.ownerId
                """, userIds, Map.of());
        var stars = counts("""
                SELECT s.ownerId, COUNT(b) FROM Skill s, SkillStar b
                WHERE s.ownerId IN :userIds AND b.skillId = s.id GROUP BY s.ownerId
                """, userIds, Map.of());
        var subscriptions = counts("""
                SELECT s.ownerId, COUNT(sub) FROM Skill s, SkillSubscription sub
                WHERE s.ownerId IN :userIds AND sub.skillId = s.id GROUP BY s.ownerId
                """, userIds, Map.of());
        var suites = counts("""
                SELECT s.createdBy, COUNT(s) FROM SkillSuite s
                WHERE s.createdBy IN :userIds GROUP BY s.createdBy
                """, userIds, Map.of());
        var reviews = counts("""
                SELECT r.submittedBy, COUNT(r) FROM ReviewTask r
                WHERE r.submittedBy IN :userIds AND r.status = :pending GROUP BY r.submittedBy
                """, userIds, Map.of("pending", ReviewTaskStatus.PENDING));
        var promotions = counts("""
                SELECT p.submittedBy, COUNT(p) FROM PromotionRequest p
                WHERE p.submittedBy IN :userIds AND p.status = :pending GROUP BY p.submittedBy
                """, userIds, Map.of("pending", ReviewTaskStatus.PENDING));

        Map<String, Long> recentVersions = new LinkedHashMap<>();
        Map<String, Instant> lastPublished = new LinkedHashMap<>();
        for (Object[] row : entities.createQuery("""
                SELECT v.createdBy,
                       SUM(CASE WHEN v.createdAt >= :since AND v.createdAt <= :asOf THEN 1 ELSE 0 END),
                       MAX(v.publishedAt)
                FROM SkillVersion v WHERE v.createdBy IN :userIds GROUP BY v.createdBy
                """, Object[].class)
                .setParameter("userIds", userIds)
                .setParameter("since", asOf.minus(30, ChronoUnit.DAYS))
                .setParameter("asOf", asOf)
                .getResultList()) {
            recentVersions.put((String) row[0], ((Number) row[1]).longValue());
            lastPublished.put((String) row[0], (Instant) row[2]);
        }

        Map<String, AdminUserStatisticsResponse> result = new LinkedHashMap<>();
        for (String userId : userIds) {
            result.put(userId, new AdminUserStatisticsResponse(
                    published.getOrDefault(userId, 0L), likes.getOrDefault(userId, 0L),
                    downloads.getOrDefault(userId, 0L), lastPublished.get(userId),
                    stars.getOrDefault(userId, 0L), subscriptions.getOrDefault(userId, 0L),
                    recentVersions.getOrDefault(userId, 0L), suites.getOrDefault(userId, 0L),
                    reviews.getOrDefault(userId, 0L) + promotions.getOrDefault(userId, 0L)));
        }
        return result;
    }

    private Map<String, Long> counts(String jpql, List<String> userIds, Map<String, Object> parameters) {
        var query = entities.createQuery(jpql, Object[].class).setParameter("userIds", userIds);
        parameters.forEach(query::setParameter);
        Map<String, Long> result = new LinkedHashMap<>();
        for (Object[] row : query.getResultList()) {
            result.put((String) row[0], ((Number) row[1]).longValue());
        }
        return result;
    }
}
