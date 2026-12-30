-- Keep approved global copies and their independent revocation workflow intact.
WITH retired AS (
    UPDATE promotion_request
       SET status = 'REJECTED',
           reviewed_by = NULL,
           reviewed_at = CURRENT_TIMESTAMP,
           review_comment = 'Skill promotion to the global namespace has been retired.',
           version = version + 1
     WHERE status = 'PENDING'
    RETURNING id, request_kind, source_skill_id, source_version_id, target_skill_id
)
INSERT INTO audit_log (action, target_type, target_id, result, detail_json, created_at)
SELECT 'PROMOTION_REJECT', 'PROMOTION_REQUEST', id, 'SUCCESS',
       jsonb_build_object('reason', 'promotion.retired', 'requestKind', request_kind,
                          'sourceSkillId', source_skill_id, 'sourceVersionId', source_version_id,
                          'targetSkillId', target_skill_id),
       CURRENT_TIMESTAMP
  FROM retired;
