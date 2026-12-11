CREATE TABLE skill_download_tracking (
    singleton boolean PRIMARY KEY CHECK (singleton),
    started_at timestamptz NOT NULL
);
INSERT INTO skill_download_tracking (singleton, started_at) VALUES (true, statement_timestamp());

CREATE TABLE skill_download_day (
    download_day date NOT NULL,
    skill_id bigint NOT NULL REFERENCES skill(id) ON DELETE CASCADE,
    downloads bigint NOT NULL,
    PRIMARY KEY (download_day, skill_id)
);

CREATE FUNCTION record_skill_download_day() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
    INSERT INTO skill_download_day VALUES ((statement_timestamp() AT TIME ZONE 'Asia/Shanghai')::date,
        NEW.id, NEW.download_count - OLD.download_count)
    ON CONFLICT (download_day, skill_id) DO UPDATE
        SET downloads = skill_download_day.downloads + EXCLUDED.downloads;
    RETURN NULL;
END $$;

CREATE TRIGGER record_skill_download_day AFTER UPDATE OF download_count ON skill
    FOR EACH ROW WHEN (NEW.download_count > OLD.download_count)
    EXECUTE FUNCTION record_skill_download_day();
