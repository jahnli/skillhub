-- Likes are independent of bookmarks and text reviews; no rating data is restored.
CREATE TABLE skill_like (
    id BIGSERIAL PRIMARY KEY,
    skill_id BIGINT NOT NULL REFERENCES skill(id) ON DELETE CASCADE,
    user_id VARCHAR(128) NOT NULL REFERENCES user_account(id) ON DELETE CASCADE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (skill_id, user_id)
);

CREATE INDEX idx_skill_like_recent ON skill_like (skill_id, created_at DESC, id DESC);
CREATE INDEX idx_skill_like_user ON skill_like (user_id);
