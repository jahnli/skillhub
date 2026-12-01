package com.iflytek.skillhub.db;

import com.iflytek.skillhub.support.PostgresTestImage;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

import static org.assertj.core.api.Assertions.assertThat;

@Testcontainers
class BuiltinNotificationNamespaceMigrationTest {
    @Container
    private static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(PostgresTestImage.name());

    @Test
    void changesOnlyStructuredNamespaceAndPreservesMalformedOrUnrelatedPayloads() {
        var datasource = new DriverManagerDataSource(POSTGRES.getJdbcUrl(), POSTGRES.getUsername(), POSTGRES.getPassword());
        var jdbc = new JdbcTemplate(datasource);
        jdbc.execute("CREATE TABLE notification (id BIGINT PRIMARY KEY, body_json TEXT, status TEXT DEFAULT 'READ', read_at TEXT DEFAULT 'original')");
        String[] bodies = {"{\"namespace\":\"global\",\"slug\":\"hello\",\"note\":\"@global/history\"}",
                "{\"namespace\":\"team\"}", "{\"nested\":{\"namespace\":\"global\"}}",
                "{broken", "[]", "null", "\"global\"", null, "{\"namespace\":\"semi\"}"};
        for (int i = 0; i < bodies.length; i++) jdbc.update("INSERT INTO notification (id, body_json) VALUES (?, ?)", i, bodies[i]);
        Flyway.configure().dataSource(datasource).baselineOnMigrate(true).baselineVersion("130")
                .target("131").locations("classpath:db/migration").load().migrate();
        assertThat(jdbc.queryForObject("SELECT body_json::jsonb ->> 'namespace' FROM notification WHERE id = 0", String.class)).isEqualTo("semi");
        assertThat(jdbc.queryForObject("SELECT body_json::jsonb ->> 'note' FROM notification WHERE id = 0", String.class)).isEqualTo("@global/history");
        for (int i = 1; i < bodies.length; i++) {
            assertThat(jdbc.queryForObject("SELECT body_json FROM notification WHERE id = ?", String.class, i)).isEqualTo(bodies[i]);
        }
        assertThat(jdbc.queryForObject("SELECT count(*) FROM notification WHERE status = 'READ' AND read_at = 'original'", Long.class)).isEqualTo((long) bodies.length);
    }
}
