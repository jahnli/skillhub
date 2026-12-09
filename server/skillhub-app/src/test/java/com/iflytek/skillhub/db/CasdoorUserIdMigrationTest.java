package com.iflytek.skillhub.db;

import com.iflytek.skillhub.domain.user.UserAccount;
import org.hibernate.cfg.Configuration;
import com.iflytek.skillhub.support.PostgresTestImage;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.MigrationVersion;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import javax.sql.DataSource;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@Testcontainers
class CasdoorUserIdMigrationTest {
    private static final String OLD_ID = "usr_00000000-0000-0000-0000-000000000001";
    private static final String OTHER_ID = "usr_00000000-0000-0000-0000-000000000002";
    private static final String SECOND_CASDOOR_ID = "usr_00000000-0000-0000-0000-000000000003";
    private static final String MIGRATION_VERSION = "135";

    @Container
    private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(PostgresTestImage.name());

    @Test
    void migratesAccountsWithCredentialsAndHistoryAsANonOwner() {
        var fixture = beforeMigration("casdoor_user_id_history", "oidc");
        var jdbc = fixture.jdbc();
        jdbc.update("""
                INSERT INTO user_account (id, display_name, merged_to_user_id) VALUES (?, 'Merged', ?)
                """, OTHER_ID, OLD_ID);
        jdbc.update("""
                INSERT INTO identity_binding (user_id, provider_code, subject, login_name)
                VALUES (?, 'github', 'unrelated-subject', 'different-login')
                """, OTHER_ID);
        jdbc.update("INSERT INTO user_account (id, display_name) VALUES (?, 'Second Employee')", SECOND_CASDOOR_ID);
        jdbc.update("""
                INSERT INTO identity_binding (user_id, provider_code, subject, login_name)
                VALUES (?, 'casdoor', 'second-subject', 'bob')
                """, SECOND_CASDOOR_ID);
        jdbc.update("""
                INSERT INTO account_merge_request (primary_user_id, secondary_user_id) VALUES (?, ?)
                """, OLD_ID, SECOND_CASDOOR_ID);
        jdbc.update("""
                INSERT INTO user_role_binding (user_id, role_id) SELECT ?, id FROM role WHERE code = 'AUDITOR'
                """, OLD_ID);
        jdbc.update("""
                INSERT INTO api_token (subject_type, subject_id, user_id, name, token_prefix, token_hash, scope_json)
                VALUES ('USER', ?, ?, 'personal', 'skh_test', 'unchanged-hash', '[]')
                """, OLD_ID, OLD_ID);
        jdbc.update("INSERT INTO audit_log (actor_user_id, action) VALUES (?, 'TEST')", OLD_ID);
        jdbc.update("""
                INSERT INTO skill_draft (namespace_id, owner_id, name, content_digest)
                SELECT id, ?, 'draft', 'digest' FROM namespace WHERE slug = 'semi'
                """, OLD_ID);
        jdbc.update("""
                INSERT INTO skill_suite_install_operation (operation_id, client_request_id, actor_key, suite_id, suite_version_id)
                VALUES ('operation', 'request', ?, 1, 1)
                """, "user:" + OLD_ID);
        jdbc.update("""
                INSERT INTO notification_email_cancel_barrier (scope_key, recipient_id, category, through_item_id, updated_at)
                VALUES (?, ?, 'PUBLISH', 1, now())
                """, "USER:" + OLD_ID + ":PUBLISH", OLD_ID);
        jdbc.update("INSERT INTO organization (id, slug, display_name, created_by) VALUES ('org', 'test-org', 'Org', ?)", OLD_ID);
        jdbc.update("""
                INSERT INTO organization_membership (id, organization_id, user_id, status, source_type)
                VALUES ('membership', 'org', ?, 'ACTIVE', 'MANUAL')
                """, OLD_ID);
        jdbc.update("""
                INSERT INTO login_connection (id, public_handle, scope_type, organization_id, display_name, adapter_key)
                VALUES ('connection', 'test-connection', 'ORGANIZATION', 'org', 'Connection', 'oidc')
                """);
        jdbc.update("""
                INSERT INTO external_identity (id, organization_id, connection_id, issuer, subject_type, subject_value, user_id)
                VALUES ('external', 'org', 'connection', 'test-issuer', 'sub', 'stable-subject', ?)
                """, OLD_ID);
        jdbc.update("""
                INSERT INTO identity_session_origin
                    (id, session_key_hash, user_id, organization_id, membership_id, login_connection_id,
                     external_identity_id, authenticated_at, assurance, organization_authority_version, membership_authority_version)
                VALUES ('session', repeat('a', 64), ?, 'org', 'membership', 'connection', 'external', now(), 'OIDC', 0, 0)
                """, OLD_ID);

        String migrationRole = "casdoor_migration_writer";
        String migrationPassword = UUID.randomUUID().toString();
        jdbc.execute("CREATE ROLE " + migrationRole + " LOGIN PASSWORD '" + migrationPassword + "'");
        jdbc.execute("GRANT USAGE ON SCHEMA " + fixture.schema() + " TO " + migrationRole);
        jdbc.execute("GRANT SELECT, UPDATE ON ALL TABLES IN SCHEMA " + fixture.schema() + " TO " + migrationRole);
        jdbc.execute("GRANT INSERT ON flyway_schema_history TO " + migrationRole);
        assertThat(jdbc.queryForObject("""
                SELECT pg_has_role(?, relowner, 'USAGE') FROM pg_class WHERE oid = 'identity_binding'::regclass
                """, Boolean.class, migrationRole)).isFalse();
        var migrationSource = new DriverManagerDataSource(fixture.source().getUrl(), migrationRole, migrationPassword);
        fixture.migrate(MIGRATION_VERSION, migrationSource);

        assertThat(jdbc.queryForObject("""
                SELECT installed_by FROM flyway_schema_history WHERE version = ? AND success
                """, String.class, MIGRATION_VERSION)).isEqualTo(migrationRole);
        assertThat(jdbc.queryForObject("SELECT display_name FROM user_account WHERE id = 'alice'", String.class))
                .isEqualTo("Employee");
        assertThat(jdbc.queryForObject("SELECT casdoor_job_level FROM user_account WHERE id = 'alice'", String.class))
                .isEqualTo("L3");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM account_merge_request WHERE primary_user_id = 'alice' AND secondary_user_id = 'bob'",
                Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM user_account WHERE id = ?", Integer.class, OLD_ID)).isZero();
        assertThat(jdbc.queryForObject("SELECT merged_to_user_id FROM user_account WHERE id = ?", String.class, OTHER_ID))
                .isEqualTo("alice");
        assertThat(jdbc.queryForObject("SELECT user_id FROM identity_binding WHERE subject = 'unrelated-subject'", String.class))
                .isEqualTo(OTHER_ID);
        assertThat(jdbc.queryForObject("""
                SELECT count(*) FROM identity_binding b
                JOIN user_role_binding r ON r.user_id = b.user_id
                JOIN audit_log a ON a.actor_user_id = b.user_id
                JOIN api_token t ON t.user_id = b.user_id AND t.subject_id = b.user_id
                JOIN skill_draft d ON d.owner_id = b.user_id
                JOIN skill_suite_install_operation o ON o.actor_key = 'user:' || b.user_id
                JOIN notification_email_cancel_barrier c ON c.recipient_id = b.user_id
                    AND c.scope_key = 'USER:' || b.user_id || ':PUBLISH'
                JOIN identity_session_origin s ON s.user_id = b.user_id
                JOIN organization_membership m ON m.id = s.membership_id AND m.user_id = s.user_id
                JOIN external_identity e ON e.id = s.external_identity_id AND e.user_id = s.user_id
                WHERE b.user_id = 'alice' AND b.subject = 'stable-subject' AND t.token_hash = 'unchanged-hash'
                """, Integer.class)).isEqualTo(1);
        assertThat(jdbc.queryForObject("""
                SELECT bool_and(NOT condeferrable) FROM pg_constraint
                WHERE conrelid = 'identity_session_origin'::regclass AND contype = 'f'
                """, Boolean.class)).isTrue();
    }

    @Test
    void rollsBackWhenTheTargetIdBelongsToAnotherAccount() {
        var fixture = beforeMigration("casdoor_user_id_conflict", "casdoor");
        var jdbc = fixture.jdbc();
        jdbc.update("INSERT INTO user_account (id, display_name) VALUES ('alice', 'Existing User')");

        assertThatThrownBy(() -> fixture.migrate(MIGRATION_VERSION, fixture.source()))
                .hasStackTraceContaining("target user ID already claimed");

        assertThat(jdbc.queryForObject("SELECT display_name FROM user_account WHERE id = 'alice'", String.class))
                .isEqualTo("Existing User");
        assertThat(jdbc.queryForObject("SELECT user_id FROM identity_binding WHERE subject = 'stable-subject'", String.class))
                .isEqualTo(OLD_ID);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM flyway_schema_history WHERE version = ?",
                Integer.class, MIGRATION_VERSION))
                .isZero();
    }

    @Test
    void keepsEmployeeProfileAndBindingThroughBothMigrations() {
        var fixture = beforeMigration("casdoor_employee_columns", "oidc");
        var jdbc = fixture.jdbc();
        jdbc.update("UPDATE user_account SET email = ?, casdoor_id = ? WHERE id = ?", "alice@example.test", "directory-1", OLD_ID);
        jdbc.execute("ALTER TABLE user_account RENAME COLUMN casdoor_id TO oidc_id");
        jdbc.execute("ALTER TABLE user_account ADD COLUMN job_level text");
        fixture.migrate("136", fixture.source());

        assertThat(jdbc.queryForObject("SELECT user_id FROM identity_binding WHERE subject = 'stable-subject'", String.class))
                .isEqualTo("alice");
        fixture.migrate("145", fixture.source());
        var config = new Configuration().addAnnotatedClass(UserAccount.class);
        config.getProperties().put("hibernate.connection.datasource", fixture.source());
        try (var factory = config.buildSessionFactory(); var session = factory.openSession()) {
            UserAccount user = session.find(UserAccount.class, "alice");
            assertThat(user.getEmail()).isEqualTo("alice@example.test");
            assertThat(user.getCasdoorProfile()).containsEntry("jobLevel", "L3").containsEntry("id", "directory-1");
        }
    }

    @Test
    void conflictingColumnsRollBackTheColumnMigration() {
        var fixture = beforeMigration("casdoor_employee_column_conflict", "oidc");
        fixture.migrate("135", fixture.source());
        var jdbc = fixture.jdbc();
        jdbc.execute("ALTER TABLE user_account ADD COLUMN oidc_id text");
        jdbc.update("UPDATE user_account SET casdoor_id = 'old', oidc_id = 'different' WHERE id = 'alice'");
        assertThatThrownBy(() -> fixture.migrate("136", fixture.source()))
                .hasStackTraceContaining("Conflicting employee profile values");
        assertThat(jdbc.queryForObject("SELECT casdoor_job_level FROM user_account WHERE id = 'alice'", String.class))
                .isEqualTo("L3");
        assertThat(jdbc.queryForObject("SELECT oidc_id FROM user_account WHERE id = 'alice'", String.class))
                .isEqualTo("different");
    }

    private Fixture beforeMigration(String schema, String provider) {
        String url = POSTGRES.getJdbcUrl() + (POSTGRES.getJdbcUrl().contains("?") ? "&" : "?") + "currentSchema=" + schema;
        var source = new DriverManagerDataSource(url, POSTGRES.getUsername(), POSTGRES.getPassword());
        var fixture = new Fixture(schema, source, new JdbcTemplate(source));
        fixture.migrate("134", source);
        fixture.jdbc().update("""
                INSERT INTO user_account (id, display_name, casdoor_job_level) VALUES (?, 'Employee', 'L3')
                """, OLD_ID);
        fixture.jdbc().update("""
                INSERT INTO identity_binding (user_id, provider_code, subject, login_name)
                VALUES (?, ?, 'stable-subject', 'alice')
                """, OLD_ID, provider);
        return fixture;
    }

    private record Fixture(String schema, DriverManagerDataSource source, JdbcTemplate jdbc) {
        void migrate(String target, DataSource migrationSource) {
            Flyway.configure().dataSource(migrationSource).schemas(schema).defaultSchema(schema)
                    .locations("classpath:db/migration")
                    .target(MigrationVersion.fromVersion(target)).load().migrate();
        }
    }
}
