package com.iflytek.skillhub.db;

import static org.assertj.core.api.Assertions.assertThat;

import com.iflytek.skillhub.support.PostgresTestImage;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;

class SkillSearchOwnershipMigrationTest {
    @Test
    void upgradeClearsStalePersonalOwnersAndAllowsIndexingWithoutAnOwner() {
        try (var postgres = new PostgreSQLContainer<>(PostgresTestImage.name())) {
            postgres.start();
            var source = new DriverManagerDataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
            Flyway.configure().dataSource(source).target("182").load().migrate();
            var jdbc = new JdbcTemplate(source);
            jdbc.execute("""
                    INSERT INTO user_account(id, display_name) VALUES ('search-owner', 'Owner');
                    INSERT INTO skill(id, namespace_id, slug, ownership_type, owner_id, maintainer_id)
                    SELECT 92001, id, 'personal', 'USER', 'search-owner', NULL FROM namespace WHERE slug = 'semi'
                    UNION ALL
                    SELECT 92002, id, 'maintained', 'NAMESPACE', NULL, 'search-owner' FROM namespace WHERE slug = 'semi'
                    UNION ALL
                    SELECT 92003, id, 'unassigned', 'NAMESPACE', NULL, NULL FROM namespace WHERE slug = 'semi';
                    INSERT INTO skill_search_document(skill_id, namespace_id, namespace_slug, owner_id, visibility, status)
                    SELECT id, namespace_id, 'semi', 'search-owner', visibility, status FROM skill WHERE id IN (92001, 92002);
                    """);

            var flyway = Flyway.configure().dataSource(source).target("183").load();
            flyway.migrate();
            assertThat(flyway.migrate().migrationsExecuted).isZero();
            assertThat(jdbc.update("""
                    INSERT INTO skill_search_document(skill_id, namespace_id, namespace_slug, owner_id, visibility, status)
                    SELECT id, namespace_id, 'semi', owner_id, visibility, status FROM skill WHERE id = 92003
                    """)).isOne();
            assertThat(jdbc.queryForList("""
                    SELECT owner_id FROM skill_search_document WHERE skill_id IN (92001, 92002, 92003) ORDER BY skill_id
                    """, String.class)).containsExactly("search-owner", null, null);
        }
    }
}
