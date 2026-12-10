INSERT INTO user_account(id, display_name)
VALUES ('rating-migration-visible', 'Visible author'),
       ('rating-migration-hidden', 'Hidden author'),
       ('rating-migration-cleared', 'Cleared author'),
       ('rating-migration-only', 'Score only author'),
       ('rating-migration-moderator', 'Moderator');

INSERT INTO skill(id, namespace_id, slug, owner_id, download_count, star_count, rating_avg, rating_count)
SELECT 900001, id, 'rating-removal-fixture', 'rating-migration-visible', 12, 1, 4.25, 4
FROM namespace WHERE slug = 'semi';

INSERT INTO skill_star(skill_id, user_id) VALUES (900001, 'rating-migration-visible');

INSERT INTO skill_rating(id, skill_id, user_id, score, review_text, review_status,
                         moderated_by, moderated_at, moderation_reason, lock_version, created_at, updated_at)
VALUES (900001, 900001, 'rating-migration-visible', 5, '保留文字评价', 'VISIBLE',
        NULL, NULL, NULL, 3, '2026-01-01T00:00:00Z', '2026-02-01T00:00:00Z'),
       (900002, 900001, 'rating-migration-hidden', 4, 'Hidden review', 'HIDDEN',
        'rating-migration-moderator', '2026-02-01T00:00:00Z', 'Policy violation', 7,
        '2026-01-01T00:00:00Z', '2026-02-01T00:00:00Z'),
       (900003, 900001, 'rating-migration-cleared', 3, NULL, 'HIDDEN',
        'rating-migration-moderator', '2026-02-01T00:00:00Z', 'Do not bypass moderation', 8,
        '2026-01-01T00:00:00Z', '2026-02-01T00:00:00Z'),
       (900004, 900001, 'rating-migration-only', 5, NULL, 'VISIBLE',
        NULL, NULL, NULL, 0, '2026-01-01T00:00:00Z', '2026-02-01T00:00:00Z');

INSERT INTO audit_log(actor_user_id, action, target_type, target_id, detail_json)
VALUES ('rating-migration-moderator', 'SKILL_REVIEW_HIDE', 'SKILL_REVIEW', 900002,
        '{"skillId":900001,"reason":"Policy violation"}');

SELECT setval('skill_rating_id_seq', 900004);
