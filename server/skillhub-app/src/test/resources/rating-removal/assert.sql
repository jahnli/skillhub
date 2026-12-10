DO $$
BEGIN
    ASSERT to_regclass('skill_rating') IS NULL, 'old rating table must be gone';
    ASSERT to_regclass('idx_skill_active_visible_rating') IS NULL, 'rating index must be gone';
    ASSERT NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema = 'public'
                       AND ((table_name = 'skill' AND column_name IN ('rating_avg', 'rating_count'))
                         OR (table_name = 'skill_review' AND column_name = 'score'))), 'score columns must be gone';
    ASSERT (SELECT count(*) FROM skill_review WHERE skill_id = 900001) = 3, 'pure rating must be removed';
    ASSERT EXISTS (SELECT 1 FROM skill_review WHERE id = 900001 AND review_text = '保留文字评价'
                   AND user_id = 'rating-migration-visible' AND review_status = 'VISIBLE' AND lock_version = 3
                   AND created_at = '2026-01-01T00:00:00Z' AND updated_at = '2026-02-01T00:00:00Z'),
        'review identity, text, lock and timestamps must survive';
    ASSERT EXISTS (SELECT 1 FROM skill_review WHERE id = 900002 AND review_status = 'HIDDEN'
                   AND moderated_by = 'rating-migration-moderator' AND moderation_reason = 'Policy violation'
                   AND lock_version = 7), 'hidden review must survive';
    ASSERT EXISTS (SELECT 1 FROM skill_review WHERE id = 900003 AND review_text IS NULL
                   AND review_status = 'HIDDEN' AND moderation_reason = 'Do not bypass moderation'
                   AND lock_version = 8), 'cleared moderation tombstone must survive';
    ASSERT EXISTS (SELECT 1 FROM audit_log a JOIN skill_review r ON r.id = a.target_id
                   WHERE a.action = 'SKILL_REVIEW_HIDE' AND a.target_type = 'SKILL_REVIEW'
                     AND r.id = 900002 AND a.detail_json::jsonb ->> 'reason' = 'Policy violation'),
        'audit reference must survive';
    ASSERT EXISTS (SELECT 1 FROM skill WHERE id = 900001 AND download_count = 12 AND star_count = 1),
        'other counters must survive';
    ASSERT EXISTS (SELECT 1 FROM skill_star WHERE skill_id = 900001 AND user_id = 'rating-migration-visible'),
        'favorites must survive';
    ASSERT nextval('skill_review_id_seq') > 900004, 'review sequence must survive';
END $$;

-- A new review can be written without any numeric score.
INSERT INTO skill_review(skill_id, user_id, review_text)
VALUES (900001, 'rating-migration-only', 'Text-only feedback');
DO $$
BEGIN
    BEGIN
        INSERT INTO skill_review(skill_id, user_id, review_text)
        VALUES (900001, 'rating-migration-only', 'Duplicate review');
        RAISE EXCEPTION 'per-user uniqueness was lost';
    EXCEPTION WHEN unique_violation THEN
        NULL;
    END;
END $$;
