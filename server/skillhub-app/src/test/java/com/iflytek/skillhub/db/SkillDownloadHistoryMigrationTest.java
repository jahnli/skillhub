package com.iflytek.skillhub.db;

import static org.assertj.core.api.Assertions.assertThat;

import com.iflytek.skillhub.dto.SkillOverview.HistoricalDownload;
import com.iflytek.skillhub.repository.SkillOverviewQueryRepository;
import com.iflytek.skillhub.support.PostgresTestImage;
import java.time.LocalDate;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.utility.DockerImageName;

class SkillDownloadHistoryMigrationTest {
    @Test
    void separatesDatedHistoricalDownloadsFromUnknownDatesAndLiveCounts() {
        var image = DockerImageName.parse(PostgresTestImage.name()).asCompatibleSubstituteFor("postgres");
        try (var postgres = new PostgreSQLContainer<>(image)) {
            postgres.start();
            var source = new DriverManagerDataSource(postgres.getJdbcUrl(), postgres.getUsername(), postgres.getPassword());
            Flyway.configure().dataSource(source).target("164").load().migrate();
            var jdbc = new JdbcTemplate(source);
            jdbc.execute("""
                UPDATE skill_download_tracking SET started_at = '2026-12-11 16:00+08';
                INSERT INTO user_account(id, display_name) VALUES ('history-owner', 'History owner');
                INSERT INTO skill(id, namespace_id, slug, owner_id, created_at, download_count)
                SELECT 90001, id, 'download-history-test', 'history-owner', '2026-12-01 00:00+08', 9 FROM namespace WHERE slug = 'semi';
                INSERT INTO skill_version(id, skill_id, version, status, created_at) VALUES
                    (90002, 90001, '1.0.0', 'PUBLISHED', '2026-12-04 17:00Z'),
                    (90003, 90001, '2.0.0', 'PUBLISHED', '2026-12-06 23:00+08');
                UPDATE skill SET latest_version_id = 90003 WHERE id = 90001;
                INSERT INTO skill_version_stats(skill_version_id, skill_id, download_count, updated_at) VALUES
                    (90002, 90001, 3, '2026-12-06 17:00Z'),
                    (90003, 90001, 6, '2026-12-11 17:00+08');
                INSERT INTO skill_download_day VALUES ('2026-12-11', 90001, 2);
                """);
            var flyway = Flyway.configure().dataSource(source).target("165").load();
            flyway.migrate();
            assertThat(flyway.migrate().migrationsExecuted).isZero();

            var repo = new SkillOverviewQueryRepository(JdbcClient.create(source));
            var day1 = LocalDate.of(2026, 12, 1);
            var day7 = day1.plusDays(6);
            var day11 = day1.plusDays(10);
            var facts = repo.read(day7, day11);
            assertThat(facts.historicalDownloads()).containsExactlyInAnyOrder(
                    new HistoricalDownload("90001", day7, day7, 1),
                    new HistoricalDownload("90001", day1.plusDays(4), day7, 2),
                    new HistoricalDownload("90001", day1, day11, 4));
            assertThat(facts.dailyDownloads()).singleElement().satisfies(d -> assertThat(d.downloads()).isEqualTo(2));
            assertThat(repo.read(day11.plusDays(1), day11.plusDays(2)).historicalDownloads()).isEmpty();
            jdbc.update("UPDATE skill SET download_count = download_count + 1 WHERE id = 90001");
            assertThat(repo.read(day7, day11).historicalDownloads()).containsExactlyInAnyOrderElementsOf(facts.historicalDownloads());
            assertThat(jdbc.queryForObject("SELECT sum(downloads) FROM skill_download_day WHERE skill_id = 90001", Long.class)).isEqualTo(3L);
        }
    }
}
