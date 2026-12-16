package com.iflytek.skillhub.repository;

import com.iflytek.skillhub.dto.SkillOverview.DailyDownload;
import com.iflytek.skillhub.dto.SkillOverview.HistoricalDownload;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Isolation;
import org.springframework.transaction.annotation.Transactional;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;

@Repository
public class SkillOverviewQueryRepository {
    public static final ZoneId ZONE = ZoneId.of("Asia/Shanghai");
    private final JdbcClient db;

    public SkillOverviewQueryRepository(JdbcClient db) { this.db = db; }

    public record Submitter(String id, String name, String openId, long submissions, long pending,
                            LocalDate lastSubmission, LocalDate oldestPending) {}
    public record Asset(String id, String name, String openId, long lifetimeDownloads, LocalDate firstPublished) {}
    public record Facts(List<Submitter> submitters, List<Asset> assets, LocalDate downloadsAvailableFrom, List<DailyDownload> dailyDownloads,
                        List<HistoricalDownload> historicalDownloads) {}

    @Transactional(readOnly = true, isolation = Isolation.REPEATABLE_READ)
    public Facts read(LocalDate start, LocalDate end) {
        var submitters = db.sql("""
            WITH reviews AS (
                SELECT submitted_by, submitted_at, status, submitted_at >= :start AND submitted_at < :stop AS in_period
                FROM review_task WHERE subject_type = 'SKILL_VERSION' AND origin_type = 'USER'
                  AND (status = 'PENDING' OR (submitted_at >= :start AND submitted_at < :stop))
            ) SELECT u.id, u.display_name AS name, u.open_id, count(*) FILTER (WHERE in_period) AS submissions,
                count(*) FILTER (WHERE r.status = 'PENDING') AS pending,
                ((max(submitted_at) FILTER (WHERE in_period)) AT TIME ZONE 'Asia/Shanghai')::date AS last_submission,
                ((min(submitted_at) FILTER (WHERE r.status = 'PENDING')) AT TIME ZONE 'Asia/Shanghai')::date AS oldest_pending
            FROM reviews r JOIN user_account u ON u.id = r.submitted_by GROUP BY u.id
            """).param("start", start.atStartOfDay(ZONE).toOffsetDateTime()).param("stop", end.plusDays(1).atStartOfDay(ZONE).toOffsetDateTime())
                .query(Submitter.class).list();
        var assets = db.sql("""
            SELECT s.id::text, coalesce(nullif(s.display_name,''),s.slug) AS name, u.open_id, s.download_count AS lifetime_downloads,
                ((SELECT min(v.published_at) FROM skill_version v WHERE v.skill_id=s.id) AT TIME ZONE 'Asia/Shanghai')::date AS first_published
            FROM skill s JOIN skill_version latest ON latest.id=s.latest_version_id AND latest.status='PUBLISHED'
            LEFT JOIN user_account u ON u.id=s.owner_id WHERE s.status='ACTIVE'
            """).query(Asset.class).list();
        var daily = db.sql("""
            SELECT d.skill_id::text AS skill_id, d.download_day AS day, d.downloads FROM skill_download_day d
            JOIN skill s ON s.id = d.skill_id AND s.status = 'ACTIVE'
            JOIN skill_version v ON v.id = s.latest_version_id AND v.status = 'PUBLISHED'
            WHERE d.download_day BETWEEN :start AND :end
            """).param("start", start).param("end", end).query(DailyDownload.class).list();
        var availableFrom = db.sql("""
            SELECT (started_at AT TIME ZONE 'Asia/Shanghai')::date
                 + CASE WHEN (started_at AT TIME ZONE 'Asia/Shanghai')::time = TIME '00:00' THEN 0 ELSE 1 END
            FROM skill_download_tracking WHERE singleton
            """)
                .query(LocalDate.class).single();
        var history = start.isBefore(availableFrom) ? db.sql("""
            SELECT h.skill_id::text AS skill_id, h.earliest_day, h.latest_day, h.downloads FROM skill_download_history h
            JOIN skill s ON s.id = h.skill_id AND s.status = 'ACTIVE'
            JOIN skill_version v ON v.id = s.latest_version_id AND v.status = 'PUBLISHED'
            WHERE h.latest_day >= :start AND h.earliest_day <= :end
            """).param("start", start).param("end", end).query(HistoricalDownload.class).list() : List.<HistoricalDownload>of();
        return new Facts(submitters, assets, availableFrom, daily, history);
    }
}
