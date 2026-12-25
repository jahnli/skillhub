package com.iflytek.skillhub.repository;

import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.dto.SkillPublisherProfileResponse;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import java.util.Collection;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

/**
 * Page-bounded directory projection for already authorized skill lists. Reuses the accounts
 * loaded for names/photos and selects only login names and role codes, never credential data.
 */
@Repository
public class SkillPublisherProfileQueryRepository {
    @PersistenceContext
    private EntityManager entityManager;

    @Transactional(readOnly = true)
    public Map<String, SkillPublisherProfileResponse> findByOwners(Collection<UserAccount> owners, String viewerId) {
        if (viewerId == null || viewerId.isBlank() || owners.isEmpty()) return Map.of();
        List<UserAccount> people = owners.stream().filter(owner -> !owner.isSystemAccount()).toList();
        if (people.isEmpty()) return Map.of();
        List<String> ids = people.stream().map(UserAccount::getId).distinct().toList();
        Map<String, String> usernames = new HashMap<>();
        entityManager.createQuery("SELECT c.userId, c.username FROM LocalCredential c WHERE c.userId IN :ids", Object[].class)
                .setParameter("ids", ids).getResultList()
                .forEach(row -> usernames.put((String) row[0], (String) row[1]));
        entityManager.createQuery("""
                SELECT i.userId, i.loginName FROM IdentityBinding i
                WHERE i.userId IN :ids AND i.loginName IS NOT NULL
                ORDER BY i.providerCode, i.loginName
                """, Object[].class).setParameter("ids", ids).getResultList().forEach(row -> {
                    String name = (String) row[1];
                    if (!name.isBlank()) usernames.putIfAbsent((String) row[0], name);
                });
        // Include the viewer only in the role lookup, even when they are not on this page.
        var roleIds = new HashSet<>(ids);
        roleIds.add(viewerId);
        Map<String, Set<String>> roles = new HashMap<>();
        entityManager.createQuery("""
                SELECT b.userId, r.code FROM UserRoleBinding b JOIN b.role r WHERE b.userId IN :ids
                """, Object[].class).setParameter("ids", roleIds).getResultList()
                .forEach(row -> roles.computeIfAbsent((String) row[0], id -> new HashSet<>()).add((String) row[1]));
        boolean superAdminViewer = roles.getOrDefault(viewerId, Set.of()).contains("SUPER_ADMIN");
        Map<String, SkillPublisherProfileResponse> result = new LinkedHashMap<>();
        people.forEach(owner -> result.put(owner.getId(), SkillPublisherProfileResponse.fromAccount(
                owner, usernames.get(owner.getId()), roles.getOrDefault(owner.getId(), Set.of()), superAdminViewer)));
        return result;
    }
}
