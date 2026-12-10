-- Deploy with the application that no longer reads or writes ratings.
-- Rating values are intentionally discarded; rollback requires a pre-upgrade backup.
DROP INDEX idx_skill_active_visible_rating;
ALTER TABLE skill DROP COLUMN rating_avg, DROP COLUMN rating_count;

-- Keep text reviews and moderation tombstones (including cleared hidden reviews).
-- Their IDs remain stable for existing SKILL_REVIEW audit references.
DELETE FROM skill_rating
WHERE (review_text IS NULL OR BTRIM(review_text) = '')
  AND review_status = 'VISIBLE'
  AND moderated_by IS NULL
  AND moderated_at IS NULL
  AND moderation_reason IS NULL;

ALTER TABLE skill_rating DROP COLUMN score;
ALTER TABLE skill_rating RENAME TO skill_review;
ALTER SEQUENCE skill_rating_id_seq RENAME TO skill_review_id_seq;
ALTER TABLE skill_review RENAME CONSTRAINT skill_rating_pkey TO skill_review_pkey;
ALTER TABLE skill_review RENAME CONSTRAINT skill_rating_skill_id_fkey TO skill_review_skill_id_fkey;
ALTER TABLE skill_review RENAME CONSTRAINT skill_rating_user_id_fkey TO skill_review_user_id_fkey;
ALTER TABLE skill_review RENAME CONSTRAINT skill_rating_skill_id_user_id_key TO skill_review_skill_id_user_id_key;
ALTER TABLE skill_review RENAME CONSTRAINT skill_rating_moderated_by_fkey TO skill_review_moderated_by_fkey;
ALTER TABLE skill_review RENAME CONSTRAINT chk_skill_rating_review_status TO chk_skill_review_status;
ALTER INDEX idx_skill_rating_skill_id RENAME TO idx_skill_review_skill_id;
ALTER INDEX idx_skill_rating_visible_reviews RENAME TO idx_skill_review_visible_reviews;
