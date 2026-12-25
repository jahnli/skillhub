package com.iflytek.skillhub.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.iflytek.skillhub.domain.audit.AuditDetail;
import com.iflytek.skillhub.domain.namespace.DepartmentNamespaces;
import com.iflytek.skillhub.domain.namespace.NamespaceAccessGrantRepository;
import com.iflytek.skillhub.domain.user.CasdoorDepartmentPaths;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import org.springframework.jdbc.core.namedparam.NamedParameterJdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * JDBC lets the offline script use the registration transaction logic without booting the server.
 * Lock accounts before teams in ID order. Insert and audit only genuinely new direct memberships.
 */
@Service
public class DepartmentMembershipService {
    public enum Outcome { WOULD_ADD, ADDED, ALREADY_MEMBER, NO_DEPARTMENT, REVIEW_ORGANIZATION,
                          UNMAPPED, TEAM_UNAVAILABLE, NO_CASDOOR_BINDING }
    public record Result(String userId, String displayName, String department, String slug, Outcome outcome) {}
    private record Account(String id, String name, String department, String hierarchy, boolean trusted) {
        Result result(String path, String slug, Outcome outcome) {
            return new Result(id, name, path, slug, outcome);
        }
    }
    private record Team(long id, String slug, String name) {}
    private record Candidate(Account account, String path) {}
    private enum Mode { PREVIEW, IMPORT, REGISTRATION }

    private final NamedParameterJdbcTemplate jdbc;
    private final NamespaceAccessGrantRepository grants;
    private final ObjectMapper json;

    public DepartmentMembershipService(NamedParameterJdbcTemplate jdbc, NamespaceAccessGrantRepository grants,
                                       ObjectMapper json) {
        this.jdbc = jdbc;
        this.grants = grants;
        this.json = json;
    }

    void register(String provider, String userId) {
        process(provider, Objects.requireNonNull(userId), Mode.REGISTRATION);
    }

    public List<Result> backfill(String provider, boolean apply) {
        return process(provider, null, apply ? Mode.IMPORT : Mode.PREVIEW);
    }

    private List<Result> process(String provider, String userId, Mode mode) {
        boolean write = mode != Mode.PREVIEW;
        if (write && !TransactionSynchronizationManager.isActualTransactionActive()) {
            throw new IllegalStateException("Department membership changes require a transaction");
        }
        String requestId = UUID.randomUUID().toString();
        var results = new ArrayList<Result>();
        var candidates = new LinkedHashMap<String, Map<String, Candidate>>();
        for (Account account : accounts(provider, userId, write)) {
            if (!account.trusted()) {
                if (mode != Mode.REGISTRATION) results.add(account.result(null, null, Outcome.NO_CASDOOR_BINDING));
                continue;
            }
            for (var path : paths(account)) {
                String display = path.isEmpty() ? account.department() : String.join(" / ", path);
                var slugs = DepartmentNamespaces.resolveAll(path);
                if (slugs.isEmpty()) {
                    Outcome reason = path.isEmpty() ? Outcome.NO_DEPARTMENT :
                            DepartmentNamespaces.requiresReview(path) ? Outcome.REVIEW_ORGANIZATION : Outcome.UNMAPPED;
                    results.add(account.result(display, null, reason));
                    continue;
                }
                for (String slug : slugs) {
                    candidates.computeIfAbsent(slug, ignored -> new LinkedHashMap<>())
                            .putIfAbsent(account.id(), new Candidate(account, display));
                }
            }
        }
        if (!candidates.isEmpty()) processTeams(candidates, mode, requestId, results);
        if (mode == Mode.REGISTRATION) auditSkipped(results, requestId);
        return results;
    }

    private void processTeams(Map<String, Map<String, Candidate>> candidates, Mode mode, String requestId,
                              List<Result> results) {
        boolean write = mode != Mode.PREVIEW;
        var teams = jdbc.query("""
                SELECT id, slug, display_name FROM namespace
                 WHERE slug IN (:slugs) AND type = 'TEAM' AND status = 'ACTIVE' ORDER BY id
                """ + (write ? " FOR UPDATE" : ""), Map.of("slugs", candidates.keySet()),
                (rs, i) -> new Team(rs.getLong("id"), rs.getString("slug"), rs.getString("display_name")));
        for (var team : teams) {
            if (!DepartmentNamespaces.matchesTeam(team.slug(), team.name())) continue;
            var users = candidates.remove(team.slug());
            var existing = new java.util.HashSet<>(jdbc.queryForList("""
                    SELECT user_id FROM namespace_member WHERE namespace_id = :id AND user_id IN (:users)
                    """, Map.of("id", team.id(), "users", users.keySet()), String.class));
            existing.addAll(grants.findActiveRoleGrantsForUsers(team.id(), users.keySet()).keySet());
            for (var candidate : users.values()) {
                var account = candidate.account();
                Outcome outcome = Outcome.ALREADY_MEMBER;
                if (!existing.contains(account.id())) {
                    if (!write) outcome = Outcome.WOULD_ADD;
                    else if (insert(team, account.id(), mode, requestId)) outcome = Outcome.ADDED;
                }
                results.add(account.result(candidate.path(), team.slug(), outcome));
            }
        }
        candidates.forEach((slug, users) -> users.values().forEach(candidate -> results.add(
                candidate.account().result(candidate.path(), slug, Outcome.TEAM_UNAVAILABLE))));
    }

    private void auditSkipped(List<Result> results, String requestId) {
        for (var result : results) {
            if (result.outcome() == Outcome.ADDED || result.outcome() == Outcome.ALREADY_MEMBER) continue;
            jdbc.update("""
                    INSERT INTO audit_log(action, target_type, target_ref, request_id, detail_json)
                    VALUES ('DEPARTMENT_NAMESPACE_SKIPPED', 'USER_ACCOUNT', :user, :request, CAST(:detail AS jsonb))
                    """, Map.of("user", result.userId(), "request", requestId, "detail", AuditDetail.builder()
                    .put("userId", result.userId()).put("department", result.department())
                    .put("slug", result.slug()).put("reason", result.outcome()).build()));
        }
    }

    private List<Account> accounts(String provider, String userId, boolean write) {
        var params = new java.util.HashMap<String, Object>();
        params.put("provider", provider);
        params.put("user", userId);
        return jdbc.query("""
                SELECT u.id, u.display_name, u.employee_department, u.department_value,
                       EXISTS (SELECT 1 FROM identity_binding b WHERE b.user_id = u.id AND b.provider_code = :provider) AS trusted
                  FROM user_account u WHERE u.status = 'ACTIVE' AND NOT u.system_account AND u.merged_to_user_id IS NULL
                """ + (userId == null ? "" : " AND u.id = :user") + " ORDER BY u.id" + (write ? " FOR UPDATE OF u" : ""),
                params, (rs, i) -> new Account(rs.getString("id"), rs.getString("display_name"),
                        rs.getString("employee_department"), rs.getString("department_value"), rs.getBoolean("trusted")));
    }

    private List<List<String>> paths(Account account) {
        if (account.hierarchy() == null) {
            return List.of(account.department() == null || account.department().isBlank()
                    ? List.of() : List.of(account.department()));
        }
        try {
            var paths = CasdoorDepartmentPaths.read(json.readTree(account.hierarchy()));
            return paths.isEmpty() ? List.of(List.of()) : paths;
        } catch (JsonProcessingException malformed) {
            return List.of(List.of());
        }
    }

    private boolean insert(Team team, String userId, Mode mode, String requestId) {
        String detail = AuditDetail.builder().put("namespaceId", team.id()).put("userId", userId)
                .put("after", "MEMBER").put("source", "DEPARTMENT_" + mode).build();
        return jdbc.update("""
                WITH added AS (
                    INSERT INTO namespace_member(namespace_id, user_id, role) VALUES (:id, :user, 'MEMBER')
                    ON CONFLICT (namespace_id, user_id) DO NOTHING RETURNING id
                )
                INSERT INTO audit_log(action, target_type, target_id, request_id, detail_json)
                SELECT 'NAMESPACE_MEMBERSHIP_CHANGE', 'NAMESPACE_MEMBER', id, :request, CAST(:detail AS jsonb) FROM added
                """, Map.of("id", team.id(), "user", userId, "request", requestId, "detail", detail)) == 1;
    }
}
