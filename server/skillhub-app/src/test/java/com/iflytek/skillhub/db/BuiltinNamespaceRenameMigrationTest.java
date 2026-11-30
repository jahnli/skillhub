package com.iflytek.skillhub.db;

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
import java.util.LinkedHashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@Testcontainers
class BuiltinNamespaceRenameMigrationTest {
    @Container
    private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(PostgresTestImage.name());

    @Test
    void upgradesInPlaceWithoutChangingResourcesMembershipOrStoredContent() {
        Fixture fixture = beforeRename("semi_upgrade");
        JdbcTemplate jdbc = fixture.jdbc();
        Long namespaceId = jdbc.queryForObject("SELECT id FROM namespace WHERE slug = 'global'", Long.class);
        jdbc.update("INSERT INTO user_account (id, display_name) VALUES ('rename-owner', 'Owner')");
        jdbc.update("INSERT INTO namespace_member (namespace_id, user_id, role) VALUES (?, 'rename-owner', 'ADMIN')", namespaceId);
        Long skillId = jdbc.queryForObject("""
                INSERT INTO skill (namespace_id, slug, owner_id) VALUES (?, 'rename-fixture', 'rename-owner') RETURNING id
                """, Long.class, namespaceId);
        Long versionId = jdbc.queryForObject("""
                INSERT INTO skill_version (skill_id, version, status, manifest_json)
                VALUES (?, '1.0.0', 'PUBLISHED', '{"coordinate":"@global/rename-fixture"}'::jsonb) RETURNING id
                """, Long.class, skillId);
        jdbc.update("""
                INSERT INTO skill_file (version_id, file_path, file_size, sha256, storage_key)
                VALUES (?, 'SKILL.md', 12, ?, 'skills/global/rename-fixture/1.0.0/SKILL.md')
                """, versionId, "a".repeat(64));
        jdbc.update("""
                INSERT INTO skill_search_document (skill_id, namespace_id, namespace_slug, owner_id, title, visibility, status)
                VALUES (?, ?, 'global', 'rename-owner', 'Rename fixture', 'PUBLIC', 'ACTIVE')
                """, skillId, namespaceId);
        Long suiteId = jdbc.queryForObject("""
                INSERT INTO skill_suite (namespace_id, slug, display_name, created_by)
                VALUES (?, 'rename-suite', 'Suite', 'rename-owner') RETURNING id
                """, Long.class, namespaceId);
        Long suiteVersionId = jdbc.queryForObject("""
                INSERT INTO skill_suite_version (suite_id, version, display_name, visibility, created_by)
                VALUES (?, '1.0.0', 'Suite', 'PUBLIC', 'rename-owner') RETURNING id
                """, Long.class, suiteId);
        jdbc.update("""
                INSERT INTO skill_suite_version_member (suite_version_id, skill_id, skill_version_id, position, entry,
                    namespace_slug_snapshot, skill_slug_snapshot, skill_version_snapshot, fingerprint_snapshot)
                VALUES (?, ?, ?, 0, TRUE, 'global', 'rename-fixture', '1.0.0', 'sha256:original')
                """, suiteVersionId, skillId, versionId);
        jdbc.update("""
                INSERT INTO skill_suite_version_member (suite_version_id, position, entry,
                    namespace_slug_snapshot, skill_slug_snapshot, skill_version_snapshot, fingerprint_snapshot)
                VALUES (?, 1, FALSE, 'global', 'removed-member', '1.0.0', 'sha256:deleted')
                """, suiteVersionId);
        jdbc.update("""
                INSERT INTO audit_log (actor_user_id, action, target_type, target_id, detail_json)
                VALUES ('rename-owner', 'SKILL_PUBLISH', 'SKILL', ?, '{"coordinate":"@global/rename-fixture"}'::jsonb)
                """, skillId);
        Map<String, String> before = preservedRows(jdbc);

        migrate(fixture.source(), fixture.schema(), "130");

        assertThat(jdbc.queryForObject("SELECT id FROM namespace WHERE slug = 'semi'", Long.class)).isEqualTo(namespaceId);
        assertThat(jdbc.queryForMap("SELECT display_name, type FROM namespace WHERE id = ?", namespaceId))
                .containsEntry("display_name", "semi").containsEntry("type", "GLOBAL");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM namespace WHERE slug = 'global'", Integer.class)).isZero();
        assertThat(preservedRows(jdbc)).isEqualTo(before);
        assertThat(jdbc.queryForMap("SELECT namespace_slug_snapshot, fingerprint_snapshot FROM skill_suite_version_member WHERE suite_version_id = ? AND position = 0", suiteVersionId))
                .containsEntry("namespace_slug_snapshot", "semi").containsEntry("fingerprint_snapshot", "sha256:original");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM skill_suite_version_member WHERE namespace_slug_snapshot = 'global'", Integer.class)).isZero();
        assertThat(jdbc.queryForObject("SELECT namespace_slug FROM skill_search_document WHERE skill_id = ?", String.class, skillId))
                .isEqualTo("semi");
    }

    @Test
    void migratesBundleCoordinatesTogetherWithoutRewritingContentOrConfirmations() {
        Fixture fixture = beforeRename("semi_bundle");
        JdbcTemplate jdbc = fixture.jdbc();
        Long namespaceId = jdbc.queryForObject("SELECT id FROM namespace WHERE slug = 'global'", Long.class);
        String manifest = """
                {"metadata":{"coordinate":{"namespace":"global","slug":"suite"}},
                 "spec":{"entry":{"namespace":"global","slug":"member"},"overview":"@global/keep-evidence",
                         "members":[{"coordinate":{"namespace":"global","slug":"member"},
                                     "packageSource":{"path":"skills/global"}},
                                    {"coordinate":{"namespace":"team","slug":"other"}}]}}
                """;
        String plan = """
                {"target":{"namespace":"global","slug":"suite"},
                 "members":[{"coordinate":{"namespace":"global","slug":"member"},
                             "fingerprint":"sha256:original","files":[{"objectKey":"staged/global/member"}]},
                            {"coordinate":{"namespace":"team","slug":"other"}}],
                 "removedMembers":[{"coordinate":{"namespace":"global","slug":"removed"}}],
                 "warningDigest":"original-confirmation"}
                """;
        for (String token : new String[]{"ready", "confirmed"}) {
            jdbc.update("""
                    INSERT INTO skill_suite_bundle_preview
                        (token, actor_id, mode, namespace_id, target_suite_slug, target_version, archive_object_key,
                         archive_sha256, manifest_json, plan_json, warning_digest, status, expires_at, confirmed_at)
                    VALUES (?, 'actor', 'CREATE', ?, 'suite', '1.0.0', 'archives/global.zip', ?, ?::jsonb, ?::jsonb,
                            'original-confirmation', ?, CURRENT_TIMESTAMP + INTERVAL '1 hour',
                            CASE WHEN ? = 'confirmed' THEN CURRENT_TIMESTAMP ELSE NULL END)
                    """, token, namespaceId, "a".repeat(64), manifest, plan,
                    token.equals("ready") ? "PREVIEW_READY" : "CONFIRMED", token);
        }
        jdbc.update("""
                INSERT INTO skill_suite_bundle_operation
                    (operation_id, preview_token, client_request_id, actor_id, mode, namespace_id,
                     target_suite_slug, target_version, reservation_key, archive_object_key, archive_sha256,
                     plan_json, warning_digest, status)
                VALUES ('op', 'confirmed', 'request', 'actor', 'CREATE', ?, 'suite', '1.0.0', 'reservation',
                        'archives/global.zip', ?, ?::jsonb, 'original-confirmation', 'RUNNING')
                """, namespaceId, "a".repeat(64), plan);
        jdbc.update("""
                INSERT INTO skill_suite_bundle_member_result
                    (operation_id, position, namespace_slug, skill_slug, source_type, requested_version,
                     relationship_change, publish_action, status, fingerprint)
                VALUES ('op', 0, 'global', 'member', 'REFERENCE', '1.0.0', 'ADDED', 'REFERENCE_VERSION', 'PLANNED', 'sha256:original')
                """);

        migrate(fixture.source(), fixture.schema(), "130");

        assertThat(jdbc.queryForObject("SELECT status FROM skill_suite_bundle_preview WHERE token = 'ready'", String.class)).isEqualTo("EXPIRED");
        assertThat(jdbc.queryForObject("SELECT expires_at <= CURRENT_TIMESTAMP FROM skill_suite_bundle_preview WHERE token = 'ready'", Boolean.class)).isTrue();
        assertThat(jdbc.queryForMap("SELECT status, warning_digest, confirmed_at IS NOT NULL AS confirmed FROM skill_suite_bundle_preview WHERE token = 'confirmed'"))
                .containsEntry("status", "CONFIRMED").containsEntry("warning_digest", "original-confirmation").containsEntry("confirmed", true);
        for (String path : new String[]{"metadata,coordinate,namespace", "spec,entry,namespace", "spec,members,0,coordinate,namespace"}) {
            assertThat(jdbc.queryForObject("SELECT manifest_json #>> string_to_array(?, ',') FROM skill_suite_bundle_preview WHERE token = 'confirmed'", String.class, path)).isEqualTo("semi");
        }
        assertThat(jdbc.queryForObject("SELECT manifest_json #>> '{spec,overview}' FROM skill_suite_bundle_preview WHERE token = 'confirmed'", String.class)).isEqualTo("@global/keep-evidence");
        for (String table : new String[]{"skill_suite_bundle_preview", "skill_suite_bundle_operation"}) {
            for (String path : new String[]{"target,namespace", "members,0,coordinate,namespace", "removedMembers,0,coordinate,namespace"}) {
                assertThat(jdbc.queryForList("SELECT plan_json #>> string_to_array(?, ',') FROM " + table, String.class, path)).containsOnly("semi");
            }
            assertThat(jdbc.queryForList("SELECT plan_json #>> '{members,1,coordinate,namespace}' FROM " + table, String.class)).containsOnly("team");
            assertThat(jdbc.queryForList("SELECT plan_json #>> '{members,0,files,0,objectKey}' FROM " + table, String.class)).containsOnly("staged/global/member");
            assertThat(jdbc.queryForList("SELECT plan_json #>> '{members,0,fingerprint}' FROM " + table, String.class)).containsOnly("sha256:original");
        }
        assertThat(jdbc.queryForMap("SELECT namespace_slug, fingerprint, status FROM skill_suite_bundle_member_result WHERE operation_id = 'op'"))
                .containsEntry("namespace_slug", "semi").containsEntry("fingerprint", "sha256:original").containsEntry("status", "PLANNED");
        assertThat(jdbc.queryForMap("SELECT status, warning_digest, archive_object_key FROM skill_suite_bundle_operation WHERE operation_id = 'op'"))
                .containsEntry("status", "RUNNING").containsEntry("warning_digest", "original-confirmation").containsEntry("archive_object_key", "archives/global.zip");
    }

    @Test
    void rejectsOccupiedSemiWithoutAdoptingOrChangingEitherNamespace() {
        Fixture fixture = beforeRename("semi_collision");
        fixture.jdbc().update("INSERT INTO user_account (id, display_name) VALUES ('team-owner', 'Team Owner')");
        fixture.jdbc().update("""
                INSERT INTO namespace (slug, display_name, type, created_by) VALUES ('semi', 'Existing team', 'TEAM', 'team-owner')
                """);
        var before = fixture.jdbc().queryForList("SELECT * FROM namespace ORDER BY id");

        assertThatThrownBy(() -> migrate(fixture.source(), fixture.schema(), "130"))
                .hasStackTraceContaining("occupied by another namespace");

        assertThat(fixture.jdbc().queryForList("SELECT * FROM namespace ORDER BY id")).isEqualTo(before);
        assertThat(fixture.jdbc().queryForObject("SELECT count(*) FROM flyway_schema_history WHERE version = '130'", Integer.class)).isZero();
    }

    @Test
    void cleanDatabaseEndsWithOneCanonicalGlobalNamespace() {
        Fixture fixture = beforeRename("semi_clean");
        migrate(fixture.source(), fixture.schema(), "130");
        assertThat(fixture.jdbc().queryForList("SELECT slug FROM namespace WHERE type = 'GLOBAL'", String.class)).containsExactly("semi");
    }

    private Map<String, String> preservedRows(JdbcTemplate jdbc) {
        Map<String, String> rows = new LinkedHashMap<>();
        for (String table : new String[]{"namespace_member", "skill", "skill_version", "skill_file", "skill_suite", "skill_suite_version", "audit_log"}) {
            rows.put(table, jdbc.queryForObject("SELECT coalesce(jsonb_agg(to_jsonb(t) ORDER BY id)::text, '[]') FROM " + table + " t", String.class));
        }
        rows.put("skill_suite_version_member", jdbc.queryForObject("SELECT coalesce(jsonb_agg(to_jsonb(t) - 'namespace_slug_snapshot' ORDER BY id)::text, '[]') FROM skill_suite_version_member t", String.class));
        return rows;
    }

    private Fixture beforeRename(String schema) {
        var admin = new JdbcTemplate(new DriverManagerDataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword()));
        admin.execute("CREATE SCHEMA " + schema);
        String url = POSTGRES.getJdbcUrl() + (POSTGRES.getJdbcUrl().contains("?") ? "&" : "?") + "currentSchema=" + schema;
        DataSource source = new DriverManagerDataSource(url, POSTGRES.getUsername(), POSTGRES.getPassword());
        migrate(source, schema, "129");
        return new Fixture(schema, source, new JdbcTemplate(source));
    }

    private void migrate(DataSource source, String schema, String target) {
        Flyway.configure().dataSource(source).schemas(schema).defaultSchema(schema).locations("classpath:db/migration")
                .target(MigrationVersion.fromVersion(target)).load().migrate();
    }

    private record Fixture(String schema, DataSource source, JdbcTemplate jdbc) {}
}
