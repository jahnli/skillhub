-- Only new Bundle submissions opt in. Existing reviews and member grants stay unchanged.
ALTER TABLE review_task
    ADD COLUMN team_bundle_auto_publication BOOLEAN NOT NULL DEFAULT FALSE;
