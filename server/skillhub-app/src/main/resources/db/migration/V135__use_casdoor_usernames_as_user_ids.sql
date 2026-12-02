-- This branch has used both casdoor and oidc as the company Casdoor registration ID.
-- Before rollout, verify each stored login_name against Casdoor using its stable subject.
LOCK TABLE user_account, identity_binding IN SHARE ROW EXCLUSIVE MODE;

CREATE TEMP TABLE casdoor_user_id_map ON COMMIT DROP AS
SELECT binding.user_id AS old_id,
       min(binding.login_name) AS new_id,
       count(DISTINCT binding.subject) = 1
           AND count(DISTINCT binding.login_name) = 1
           AND bool_and(binding.login_name IS NOT NULL AND binding.login_name <> binding.subject) AS unambiguous
FROM identity_binding binding
JOIN user_account account ON account.id = binding.user_id
WHERE binding.provider_code IN ('casdoor', 'oidc')
  AND NOT account.system_account
  AND binding.user_id ~ '^usr_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
GROUP BY binding.user_id;

DO $$
DECLARE
    invalid_id text;
    reference_updates text;
    ref record;
BEGIN
    SELECT old_id INTO invalid_id
    FROM casdoor_user_id_map
    WHERE NOT unambiguous
       OR new_id !~ '^[A-Za-z0-9][A-Za-z0-9._@+-]{0,127}$'
       OR lower(new_id) ~ '^usr_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
       OR lower(new_id) IN ('local-admin', 'local-user', 'docker-admin',
                            'builtin-skill-publisher', 'github-sync-publisher')
    ORDER BY old_id LIMIT 1;
    IF FOUND THEN
        RAISE EXCEPTION 'Casdoor username migration: invalid, reserved or ambiguous login_name for account %', invalid_id;
    END IF;

    SELECT mapping.old_id INTO invalid_id
    FROM casdoor_user_id_map mapping
    WHERE EXISTS (SELECT 1 FROM user_account account WHERE account.id = mapping.new_id)
       OR EXISTS (SELECT 1 FROM casdoor_user_id_map other
                  WHERE other.new_id = mapping.new_id AND other.old_id <> mapping.old_id)
    ORDER BY mapping.old_id LIMIT 1;
    IF FOUND THEN
        RAISE EXCEPTION 'Casdoor username migration: target user ID already claimed for account %', invalid_id;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM casdoor_user_id_map) THEN
        RETURN;
    END IF;

    ALTER TABLE casdoor_user_id_map ADD PRIMARY KEY (old_id), ADD UNIQUE (new_id);

    -- Immediate FKs are checked at the end of the statement. Update the account and
    -- its FK references together, including the user_id shared by the session FKs.
    -- Group assignments by table so a row with multiple references is updated once.
    WITH reference_columns AS (
        SELECT 'user_account'::regclass AS table_name, 'id'::name AS column_name
        UNION
        SELECT fk.conrelid::regclass, source_column.attname
        FROM pg_constraint fk
        JOIN pg_attribute account_id ON account_id.attrelid = fk.confrelid
            AND account_id.attname = 'id' AND fk.confkey = ARRAY[account_id.attnum]
        JOIN pg_attribute source_column ON source_column.attrelid = fk.conrelid
            AND fk.conkey = ARRAY[source_column.attnum]
        WHERE fk.contype = 'f' AND fk.confrelid = 'user_account'::regclass
    ), table_updates AS (
        SELECT table_name,
               string_agg(format(
                   '%1$I = COALESCE((SELECT new_id FROM pg_temp.casdoor_user_id_map WHERE old_id = target.%1$I), target.%1$I)',
                   column_name), ', ' ORDER BY column_name) AS assignments,
               string_agg(format('target.%I IN (SELECT old_id FROM pg_temp.casdoor_user_id_map)', column_name),
                          ' OR ' ORDER BY column_name) AS conditions
        FROM reference_columns
        GROUP BY table_name
    )
    SELECT string_agg(format(
        'rewrite_%s AS (UPDATE %s AS target SET %s WHERE %s)',
        table_name::oid, table_name, assignments, conditions), ', ' ORDER BY table_name::oid)
    INTO reference_updates
    FROM table_updates;

    EXECUTE 'WITH ' || reference_updates || ' SELECT 1';

    -- Application-managed relational references with no foreign key to user_account.
    FOR ref IN SELECT * FROM (VALUES
        ('user_account', 'merged_to_user_id'),
        ('skill_search_document', 'owner_id'),
        ('skill_report', 'reporter_id'),
        ('skill_report', 'handled_by'),
        ('user_notification', 'user_id'),
        ('notification', 'recipient_id'),
        ('notification_preference', 'user_id'),
        ('skill_subscription', 'user_id'),
        ('scan_task_outbox', 'publisher_id'),
        ('skill_suite', 'created_by'),
        ('skill_suite', 'updated_by'),
        ('skill_suite', 'hidden_by'),
        ('skill_suite_version', 'created_by'),
        ('skill_suite_version', 'yanked_by'),
        ('skill_suite_bundle_preview', 'actor_id'),
        ('skill_suite_bundle_operation', 'actor_id'),
        ('promotion_request', 'revoked_by'),
        ('system_setting', 'updated_by'),
        ('external_role_grant_rule', 'created_by'),
        ('external_role_grant_rule', 'updated_by'),
        ('skill_draft', 'owner_id'),
        ('runtime_binding', 'updated_by'),
        ('validation_run', 'triggered_by'),
        ('skill_avatar_candidate', 'submitted_by'),
        ('skill_avatar_candidate', 'reviewed_by'),
        ('skill_avatar_upload', 'uploaded_by'),
        ('namespace_invitation', 'issued_by'),
        ('namespace_invitation', 'consumed_by'),
        ('namespace_invitation_history', 'issued_by'),
        ('namespace_invitation_history', 'consumed_by'),
        ('github_deep_discovery_config', 'updated_by'),
        ('github_platform_collection_control', 'updated_by'),
        ('notification_email_delivery', 'recipient_id'),
        ('notification_email_item', 'recipient_id')
    ) AS columns(table_name, column_name) LOOP
        EXECUTE format('UPDATE %I t SET %I = m.new_id FROM casdoor_user_id_map m WHERE t.%I = m.old_id',
                       ref.table_name, ref.column_name, ref.column_name);
    END LOOP;

    UPDATE api_token token SET subject_id = mapping.new_id
    FROM casdoor_user_id_map mapping
    WHERE token.subject_type = 'USER' AND token.subject_id = mapping.old_id;

    UPDATE skill_suite_install_operation operation SET actor_key = 'user:' || mapping.new_id
    FROM casdoor_user_id_map mapping WHERE operation.actor_key = 'user:' || mapping.old_id;

    UPDATE notification_email_cancel_barrier barrier
    SET recipient_id = mapping.new_id, scope_key = 'USER:' || mapping.new_id || ':' || barrier.category
    FROM casdoor_user_id_map mapping WHERE barrier.recipient_id = mapping.old_id;
END $$;
