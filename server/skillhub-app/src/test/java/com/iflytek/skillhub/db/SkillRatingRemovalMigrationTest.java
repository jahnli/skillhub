package com.iflytek.skillhub.db;

import static org.assertj.core.api.Assertions.assertThat;

import com.iflytek.skillhub.support.PostgresTestImage;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.core.io.ClassPathResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;

class SkillRatingRemovalMigrationTest {
    @Test
    void upgradeDiscardsScoresAndPreservesReviewsModerationAndAuditReferences() throws Exception {
        try (var postgres = new PostgreSQLContainer<>(PostgresTestImage.name())) {
            postgres.start();
            var source = new DriverManagerDataSource(
                    postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
            Flyway.configure().dataSource(source).locations("classpath:db/migration")
                    .target("161").load().migrate();
            var jdbc = new JdbcTemplate(source);
            jdbc.execute(new ClassPathResource("rating-removal/seed.sql")
                    .getContentAsString(java.nio.charset.StandardCharsets.UTF_8));
            var history = jdbc.queryForList("SELECT version, checksum FROM flyway_schema_history ORDER BY installed_rank");

            var flyway = Flyway.configure().dataSource(source).locations("classpath:db/migration").target("162").load();
            assertThat(flyway.migrate().migrationsExecuted).isEqualTo(1);
            jdbc.execute(new ClassPathResource("rating-removal/assert.sql")
                    .getContentAsString(java.nio.charset.StandardCharsets.UTF_8));
            assertThat(jdbc.queryForList("SELECT version, checksum FROM flyway_schema_history "
                    + "WHERE version <> '162' ORDER BY installed_rank")).isEqualTo(history);
            flyway.validate();
            assertThat(flyway.migrate().migrationsExecuted).isZero();

            var latest = Flyway.configure().dataSource(source).locations("classpath:db/migration").load();
            latest.migrate();
            latest.validate();
            assertThat(latest.migrate().migrationsExecuted).isZero();
        }
    }
}
