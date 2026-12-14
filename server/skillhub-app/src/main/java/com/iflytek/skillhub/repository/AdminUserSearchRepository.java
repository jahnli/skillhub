package com.iflytek.skillhub.repository;

import com.iflytek.skillhub.auth.entity.UserRoleBinding;
import com.iflytek.skillhub.domain.user.UserAccount;
import com.iflytek.skillhub.domain.user.UserStatus;
import jakarta.persistence.EntityManager;
import jakarta.persistence.TypedQuery;
import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.CriteriaQuery;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import jakarta.persistence.criteria.Subquery;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Repository;
import org.springframework.util.StringUtils;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.LinkedHashMap;

/**
 * Custom query repository that builds pageable admin-user search results with
 * optional filters.
 *
 * <p>This class is an intentional exception to the usual domain-port vs.
 * app-query-repository split. The admin user search screen needs an ad hoc,
 * pageable, multi-field filter over {@link UserAccount} that is not used by
 * domain mutation workflows, and expressing it as a dedicated criteria-based
 * query is clearer than widening the domain repository port for one management
 * console use case.
 */
@Repository
public class AdminUserSearchRepository {

    private final EntityManager entityManager;

    public AdminUserSearchRepository(EntityManager entityManager) {
        this.entityManager = entityManager;
    }

    public Page<UserAccount> search(String search, UserStatus status, String role, Pageable pageable) {
        CriteriaBuilder builder = entityManager.getCriteriaBuilder();

        CriteriaQuery<UserAccount> query = builder.createQuery(UserAccount.class);
        Root<UserAccount> root = query.from(UserAccount.class);
        List<Predicate> predicates = buildPredicates(search, status, role, builder, query, root);
        query.select(root)
                .where(predicates.toArray(Predicate[]::new))
                .orderBy(builder.desc(root.get("createdAt")), builder.asc(root.get("id")));

        TypedQuery<UserAccount> typedQuery = entityManager.createQuery(query);
        typedQuery.setFirstResult((int) pageable.getOffset());
        typedQuery.setMaxResults(pageable.getPageSize());
        List<UserAccount> users = typedQuery.getResultList();

        CriteriaQuery<Long> countQuery = builder.createQuery(Long.class);
        Root<UserAccount> countRoot = countQuery.from(UserAccount.class);
        List<Predicate> countPredicates = buildPredicates(search, status, role, builder, countQuery, countRoot);
        countQuery.select(builder.count(countRoot))
                .where(countPredicates.toArray(Predicate[]::new));
        long total = entityManager.createQuery(countQuery).getSingleResult();

        return new PageImpl<>(users, pageable, total);
    }

    /** Counts current ownership for this page, including hidden/archived skills, without version joins. */
    public Map<String, Long> countSkillsByOwnerId(List<String> userIds) {
        if (userIds.isEmpty()) {
            return Map.of();
        }
        Map<String, Long> counts = new LinkedHashMap<>();
        for (Object[] row : entityManager.createQuery("""
                SELECT s.ownerId, COUNT(s)
                FROM Skill s
                WHERE s.ownerId IN :userIds
                GROUP BY s.ownerId
                """, Object[].class)
                .setParameter("userIds", userIds)
                .getResultList()) {
            counts.put((String) row[0], (Long) row[1]);
        }
        return counts;
    }

    private List<Predicate> buildPredicates(
            String search,
            UserStatus status,
            String role,
            CriteriaBuilder builder,
            CriteriaQuery<?> query,
            Root<UserAccount> root) {
        List<Predicate> predicates = new ArrayList<>();
        if (StringUtils.hasText(search)) {
            String normalized = "%" + search.trim().toLowerCase(Locale.ROOT) + "%";
            predicates.add(builder.or(
                    builder.like(builder.lower(root.get("id")), normalized),
                    builder.like(builder.lower(root.get("displayName")), normalized),
                    builder.like(builder.lower(root.get("email")), normalized)
            ));
        }
        if (status != null) {
            predicates.add(builder.equal(root.get("status"), status));
        }
        if (role != null) {
            Predicate matches = hasBinding(query, builder, root, role);
            // Accounts without an explicit binding are displayed as ordinary users.
            predicates.add("USER".equals(role)
                    ? builder.or(matches, builder.not(hasBinding(query, builder, root, null)))
                    : matches);
        }
        return predicates;
    }

    private Predicate hasBinding(CriteriaQuery<?> query, CriteriaBuilder builder, Root<UserAccount> user, String role) {
        Subquery<Integer> bindingQuery = query.subquery(Integer.class);
        Root<UserRoleBinding> binding = bindingQuery.from(UserRoleBinding.class);
        Predicate forUser = builder.equal(binding.get("userId"), user.get("id"));
        bindingQuery.select(builder.literal(1)).where(role == null ? forUser
                : builder.and(forUser, builder.equal(binding.get("role").get("code"), role)));
        return builder.exists(bindingQuery);
    }
}
