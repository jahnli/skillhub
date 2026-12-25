package com.iflytek.skillhub.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.iflytek.skillhub.TestRedisConfig;
import com.iflytek.skillhub.auth.identity.IdentityBindingService;
import com.iflytek.skillhub.auth.oauth.OAuthClaims;
import com.iflytek.skillhub.domain.user.UserStatus;
import com.iflytek.skillhub.search.SearchRebuildService;
import com.iflytek.skillhub.service.DepartmentMembershipService.Outcome;
import com.iflytek.skillhub.service.DepartmentMembershipService.Result;
import com.iflytek.skillhub.storage.ObjectStorageService;
import com.iflytek.skillhub.support.PostgresTestImage;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.transaction.support.TransactionTemplate;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

@SpringBootTest(properties = {"skillhub.builtin-skills.enabled=false", "skillhub.bootstrap.admin.enabled=false",
        "skillhub.namespace.personal-provisioning.enabled=false"})
@ActiveProfiles("test")
@Import(TestRedisConfig.class)
@Testcontainers
class DepartmentMembershipPostgresTest {
    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(PostgresTestImage.name());

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.datasource.driver-class-name", () -> "org.postgresql.Driver");
        registry.add("spring.jpa.database-platform", () -> "org.hibernate.dialect.PostgreSQLDialect");
        registry.add("spring.flyway.enabled", () -> true);
        registry.add("spring.jpa.hibernate.ddl-auto", () -> "validate");
    }

    @MockitoBean ObjectStorageService storage;
    @MockitoBean SearchRebuildService searchRebuild;
    @Autowired JdbcTemplate jdbc;
    @Autowired IdentityBindingService auth;
    @Autowired AdminUserAppService admin;
    @Autowired DepartmentMembershipService service;
    @Autowired TransactionTemplate transactions;

    @Test
    void onlyRegistrationOrFirstApprovalGrantsAndLogsPerPath() {
        jdbc.update("""
                INSERT INTO namespace(slug, display_name, type) VALUES
                ('yes','YES 事业部','TEAM'), ('ai','AI应用事业部','TEAM'), ('hr','人力资源部','TEAM')
                """);
        var claims = claims("initial", """
                [{"name":"一组","department_path_infos":[{"department_name":"FDC事业部"},{"department_name":"一组"}]},
                 {"name":"SPC事业部"},{"name":"AI应用技术部"},{"name":"未对应部"}]
                """);
        auth.bindOrCreate(claims, UserStatus.ACTIVE);
        assertThat(roles("initial")).containsExactly("ai:MEMBER", "yes:MEMBER");
        assertThat(jdbc.queryForObject("""
                SELECT detail_json->>'department' FROM audit_log
                 WHERE action='DEPARTMENT_NAMESPACE_SKIPPED' AND target_ref='initial'
                """, String.class)).isEqualTo("未对应部");
        assertThat(audits("initial")).isEqualTo(2);
        auth.bindOrCreate(claims("initial", "{\"name\":\"人力资源部\"}"), UserStatus.ACTIVE);
        admin.updateUserStatus("initial", "DISABLED");
        admin.updateUserStatus("initial", "ACTIVE");
        assertThat(roles("initial")).containsExactly("ai:MEMBER", "yes:MEMBER");
        auth.createPendingUserIfAbsent(claims("pending-person", "{\"name\":\"人力资源部\"}"));
        assertThat(roles("pending-person")).isEmpty();
        admin.updateUserStatus("pending-person", "ACTIVE");
        assertThat(roles("pending-person")).containsExactly("hr:MEMBER");
    }

    @Test
    void registrationAndApprovalGrantEveryMatchingLevelOnceAcrossPaths() {
        jdbc.update("""
                INSERT INTO namespace(slug, display_name, type) VALUES
                ('marketing','市场部','TEAM'), ('project-ops','项目运营部','TEAM'), ('finance','财务部','TEAM')
                """);
        String hierarchy = """
                [{"name":"市场部","department_path_infos":[{"department_name":"项目运营部"}]},
                 {"name":"财务部","department_path_infos":[{"department_name":"市场部"}]}]
                """;
        auth.bindOrCreate(claims("multi-active", hierarchy), UserStatus.ACTIVE);
        auth.createPendingUserIfAbsent(claims("multi-pending", hierarchy));
        assertThat(roles("multi-pending")).isEmpty();
        admin.updateUserStatus("multi-pending", "ACTIVE");
        for (String user : List.of("multi-active", "multi-pending")) {
            assertThat(roles(user)).containsExactly("finance:MEMBER", "marketing:MEMBER", "project-ops:MEMBER");
            assertThat(audits(user)).isEqualTo(3);
        }
    }

    @Test
    void previewRollbackAndIdempotentBackfillPreserveRolesAndSkipUnavailableTeams() {
        jdbc.update("""
                INSERT INTO namespace(slug,display_name,type,status) VALUES ('eap','EAP事业部','TEAM','ACTIVE'),
                ('it','IT支持部','TEAM','ACTIVE'), ('erp','ERP事业部','TEAM','FROZEN'), ('td','其他','TEAM','ACTIVE')
                """);
        jdbc.update("""
                INSERT INTO user_account(id,display_name,department_value) VALUES
                ('existing','Example','[{"name":"EAP事业部","department_path_infos":[{"department_name":"IT支持部"}]},
                                  {"name":"采购部"},
                                  {"name":"软件工程支持部"},{"name":"ERP第一事业部"}]'),
                ('unbound','Other','[{"name":"IT支持部"}]'), ('missing','Missing',NULL)
                """);
        jdbc.update("""
                INSERT INTO identity_binding(user_id,provider_code,subject) VALUES
                ('existing','oidc','existing'),('unbound','github','unbound'),('missing','oidc','missing')
                """);
        jdbc.update("INSERT INTO namespace_member(namespace_id,user_id,role) SELECT id,'existing','ADMIN' FROM namespace WHERE slug='eap'");
        List<Result> preview = transactions.execute(status -> service.backfill("oidc", false));
        assertThat(preview).filteredOn(row -> row.userId().equals("existing")).extracting(Result::outcome)
                .containsExactlyInAnyOrder(Outcome.WOULD_ADD, Outcome.ALREADY_MEMBER, Outcome.TEAM_UNAVAILABLE,
                        Outcome.TEAM_UNAVAILABLE, Outcome.TEAM_UNAVAILABLE);
        assertThat(preview).filteredOn(row -> row.userId().equals("missing")).extracting(Result::outcome)
                .containsExactly(Outcome.NO_DEPARTMENT);
        assertThat(roles("existing")).containsExactly("eap:ADMIN");
        assertThatThrownBy(() -> transactions.executeWithoutResult(status -> {
            service.backfill("oidc", true);
            throw new IllegalStateException("rollback");
        })).isInstanceOf(IllegalStateException.class).hasMessage("rollback");
        assertThat(roles("existing")).containsExactly("eap:ADMIN");
        assertThat(audits("existing")).isZero();
        transactions.executeWithoutResult(status -> service.backfill("oidc", true));
        transactions.executeWithoutResult(status -> service.backfill("oidc", true));
        assertThat(roles("existing")).containsExactly("eap:ADMIN", "it:MEMBER");
        assertThat(roles("unbound")).isEmpty();
        assertThat(audits("existing")).isEqualTo(1);
    }

    @Test
    void registrationWithoutDepartmentStillCompletesAndIsAudited() {
        auth.bindOrCreate(claims("no-dept", "[]"), UserStatus.ACTIVE);
        assertThat(roles("no-dept")).isEmpty();
        assertThat(jdbc.queryForObject("""
                SELECT detail_json->>'reason' FROM audit_log
                 WHERE action='DEPARTMENT_NAMESPACE_SKIPPED' AND target_ref='no-dept'
                """, String.class)).isEqualTo("NO_DEPARTMENT");
    }

    private OAuthClaims claims(String user, String hierarchy) {
        return new OAuthClaims("casdoor", user, null, false, user,
                Map.of("preferred_username", user, "properties", Map.of("department_value", hierarchy)));
    }

    private List<String> roles(String user) {
        return jdbc.queryForList("""
                SELECT n.slug || ':' || m.role FROM namespace_member m JOIN namespace n ON n.id=m.namespace_id
                 WHERE m.user_id=? AND n.type='TEAM' ORDER BY n.slug
                """, String.class, user);
    }

    private int audits(String user) {
        return jdbc.queryForObject("""
                SELECT count(*) FROM audit_log WHERE action='NAMESPACE_MEMBERSHIP_CHANGE' AND detail_json->>'userId'=?
                """, Integer.class, user);
    }
}
