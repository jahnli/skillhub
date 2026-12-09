package com.iflytek.skillhub.db;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.iflytek.skillhub.support.PostgresTestImage;
import java.nio.file.Files;
import java.nio.file.Path;
import org.flywaydb.core.Flyway;
import org.flywaydb.core.api.exception.FlywayValidateException;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;

class EmployeeProfileMigrationUpgradeTest {
    @TempDir
    Path incompleteMigrations;

    @Test
    void restoredV144ValidatesExistingHistoryAndPreservesProfileData() throws Exception {
        try (var postgres = new PostgreSQLContainer<>(PostgresTestImage.name())) {
            postgres.start();
            var source = new DriverManagerDataSource(
                    postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
            Flyway.configure().dataSource(source).locations("classpath:db/migration").target("143").load().migrate();
            var jdbc = new JdbcTemplate(source);
            jdbc.update("INSERT INTO user_account(id, display_name, employee_location) VALUES (?, ?, ?)",
                    "migration-user", "Existing user", "Existing location");

            // This regression reconstructs the historical V143 -> V145 release.
            var flyway = Flyway.configure().dataSource(source).locations("classpath:db/migration").target("145").load();
            assertThat(flyway.migrate().migrationsExecuted).isEqualTo(2);
            assertThat(jdbc.queryForMap(
                    "SELECT script, checksum, success FROM flyway_schema_history WHERE version = '144'"))
                    .containsEntry("script", "V144__add_preferred_language.sql")
                    .containsEntry("checksum", -1363390826)
                    .containsEntry("success", true);
            jdbc.update("UPDATE user_account SET preferred_language = ?, employee_cover_url = ? WHERE id = ?",
                    "zh-CN", "https://example.invalid/cover.png", "migration-user");
            var history = jdbc.queryForList(
                    "SELECT version, script, checksum, success FROM flyway_schema_history ORDER BY installed_rank");
            var profile = jdbc.queryForMap(
                    "SELECT display_name, employee_location, preferred_language, employee_cover_url "
                            + "FROM user_account WHERE id = 'migration-user'");

            // Reproduce the release that omitted an already applied V144 between V143 and V145.
            var resources = new PathMatchingResourcePatternResolver().getResources("classpath:db/migration/*.sql");
            for (var resource : resources) {
                String name = resource.getFilename();
                if ("V144__add_preferred_language.sql".equals(name)) {
                    continue;
                }
                try (var stream = resource.getInputStream()) {
                    Files.copy(stream, incompleteMigrations.resolve(name));
                }
            }
            var incomplete = Flyway.configure().dataSource(source)
                    .locations("filesystem:" + incompleteMigrations.toAbsolutePath())
                    .load();
            assertThatThrownBy(incomplete::validate)
                    .isInstanceOf(FlywayValidateException.class)
                    .hasMessageContaining("Detected applied migration not resolved locally: 144");

            flyway.validate();
            assertThat(flyway.migrate().migrationsExecuted).isZero();
            assertThat(flyway.info().pending()).isEmpty();
            assertThat(jdbc.queryForList(
                    "SELECT version, script, checksum, success FROM flyway_schema_history ORDER BY installed_rank"))
                    .isEqualTo(history);
            assertThat(jdbc.queryForMap(
                    "SELECT display_name, employee_location, preferred_language, employee_cover_url "
                            + "FROM user_account WHERE id = 'migration-user'"))
                    .isEqualTo(profile)
                    .containsEntry("display_name", "Existing user")
                    .containsEntry("employee_location", "Existing location")
                    .containsEntry("preferred_language", "zh-CN")
                    .containsEntry("employee_cover_url", "https://example.invalid/cover.png");
        }
    }
}
