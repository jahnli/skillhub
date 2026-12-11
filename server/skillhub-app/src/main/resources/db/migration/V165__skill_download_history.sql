CREATE TABLE skill_download_history (
    skill_id bigint NOT NULL REFERENCES skill(id) ON DELETE CASCADE,
    earliest_day date NOT NULL,
    latest_day date NOT NULL CHECK (latest_day >= earliest_day),
    downloads bigint NOT NULL CHECK (downloads > 0),
    PRIMARY KEY (skill_id, earliest_day, latest_day)
);

-- Freeze the pre-V164 evidence before later downloads overwrite version_stats.updated_at.
-- One MVCC snapshot sees both counters and the trigger's daily increments together.
WITH baseline AS (
    SELECT s.id, (s.created_at AT TIME ZONE 'Asia/Shanghai')::date AS created_day,
           t.started_at, (t.started_at AT TIME ZONE 'Asia/Shanghai')::date AS cutoff_day,
           s.download_count - coalesce(d.tracked, 0) AS downloads
    FROM skill s CROSS JOIN skill_download_tracking t
    LEFT JOIN (SELECT skill_id, sum(downloads) AS tracked FROM skill_download_day GROUP BY skill_id) d
        ON d.skill_id = s.id
    WHERE s.download_count > coalesce(d.tracked, 0)
), versions AS (
    SELECT b.id, (v.created_at AT TIME ZONE 'Asia/Shanghai')::date AS first_day,
           (st.updated_at AT TIME ZONE 'Asia/Shanghai')::date AS last_day, st.download_count AS n,
           sum(st.download_count) OVER (PARTITION BY b.id) AS known, b.downloads
    FROM baseline b JOIN skill_version_stats st ON st.skill_id = b.id
    JOIN skill_version v ON v.id = st.skill_version_id AND v.skill_id = b.id
    WHERE st.download_count > 0 AND st.updated_at < b.started_at AND v.created_at <= st.updated_at
), evidence AS (
    -- Only the last increment has a timestamp. Earlier increments can fall anywhere in the window.
    SELECT id, last_day AS earliest, last_day AS latest, 1::bigint AS n FROM versions WHERE known <= downloads
    UNION ALL
    SELECT id, first_day, last_day, n - 1 FROM versions WHERE n > 1 AND known <= downloads
), buckets AS (
    SELECT * FROM evidence
    UNION ALL
    -- Deleted or subsequently downloaded versions may have lost their pre-tracking timestamps.
    SELECT b.id, least(b.created_day, b.cutoff_day), b.cutoff_day, b.downloads - coalesce(e.known, 0)
    FROM baseline b LEFT JOIN (SELECT id, sum(n) AS known FROM evidence GROUP BY id) e ON e.id = b.id
    WHERE b.downloads > coalesce(e.known, 0)
)
INSERT INTO skill_download_history (skill_id, earliest_day, latest_day, downloads)
SELECT id, earliest, latest, sum(n) FROM buckets GROUP BY id, earliest, latest;
