-- Rename the existing aggregate in place. Never adopt a user-owned @semi namespace.
LOCK TABLE namespace IN SHARE ROW EXCLUSIVE MODE;

-- Rewrite only schema-owned coordinates, never arbitrary strings/package metadata.
CREATE FUNCTION pg_temp.semi_coordinate(value JSONB) RETURNS JSONB
LANGUAGE SQL IMMUTABLE AS $$
    SELECT CASE WHEN value ->> 'namespace' = 'global'
        THEN jsonb_set(value, '{namespace}', '"semi"'::jsonb) ELSE value END
$$;

CREATE FUNCTION pg_temp.semi_members(value JSONB) RETURNS JSONB
LANGUAGE SQL IMMUTABLE AS $$
    SELECT COALESCE(jsonb_agg(
        CASE WHEN member #>> '{coordinate,namespace}' = 'global'
            THEN jsonb_set(member, '{coordinate}', pg_temp.semi_coordinate(member -> 'coordinate'))
            ELSE member END ORDER BY ordinal), '[]'::jsonb)
    FROM jsonb_array_elements(value) WITH ORDINALITY AS members(member, ordinal)
$$;

CREATE FUNCTION pg_temp.semi_plan(value JSONB) RETURNS JSONB
LANGUAGE plpgsql IMMUTABLE AS $$
BEGIN
    IF value #>> '{target,namespace}' = 'global' THEN
        value := jsonb_set(value, '{target}', pg_temp.semi_coordinate(value -> 'target'));
    END IF;
    IF jsonb_typeof(value -> 'members') = 'array' THEN
        value := jsonb_set(value, '{members}', pg_temp.semi_members(value -> 'members'));
    END IF;
    IF jsonb_typeof(value -> 'removedMembers') = 'array' THEN
        value := jsonb_set(value, '{removedMembers}', pg_temp.semi_members(value -> 'removedMembers'));
    END IF;
    RETURN value;
END;
$$;

CREATE FUNCTION pg_temp.semi_manifest(value JSONB) RETURNS JSONB
LANGUAGE plpgsql IMMUTABLE AS $$
BEGIN
    IF value #>> '{metadata,coordinate,namespace}' = 'global' THEN
        value := jsonb_set(value, '{metadata,coordinate}', pg_temp.semi_coordinate(value #> '{metadata,coordinate}'));
    END IF;
    IF value #>> '{spec,entry,namespace}' = 'global' THEN
        value := jsonb_set(value, '{spec,entry}', pg_temp.semi_coordinate(value #> '{spec,entry}'));
    END IF;
    IF jsonb_typeof(value #> '{spec,members}') = 'array' THEN
        value := jsonb_set(value, '{spec,members}', pg_temp.semi_members(value #> '{spec,members}'));
    END IF;
    RETURN value;
END;
$$;

DO $$
DECLARE
    builtin_id BIGINT;
    builtin_slug TEXT;
BEGIN
    IF (SELECT count(*) FROM namespace WHERE type = 'GLOBAL') <> 1 THEN
        RAISE EXCEPTION 'Cannot rename built-in namespace: expected exactly one GLOBAL namespace';
    END IF;

    SELECT id, slug INTO builtin_id, builtin_slug FROM namespace WHERE type = 'GLOBAL';
    IF builtin_slug NOT IN ('global', 'semi') THEN
        RAISE EXCEPTION 'Cannot rename built-in namespace: unexpected GLOBAL slug %', builtin_slug;
    END IF;
    IF EXISTS (SELECT 1 FROM namespace WHERE slug IN ('semi', 'global') AND id <> builtin_id) THEN
        RAISE EXCEPTION 'Cannot rename built-in namespace: semi or legacy global slug is occupied by another namespace';
    END IF;

    UPDATE namespace SET slug = 'semi', display_name = 'semi', updated_at = CURRENT_TIMESTAMP
    WHERE id = builtin_id;

    -- This is a current search projection, not package content or a historical snapshot.
    UPDATE skill_search_document SET namespace_slug = 'semi' WHERE namespace_id = builtin_id;

    -- Include tombstones whose skill/version foreign keys have already been cleared.
    UPDATE skill_suite_version_member SET namespace_slug_snapshot = 'semi'
    WHERE namespace_slug_snapshot = 'global';

    UPDATE skill_suite_bundle_member_result SET namespace_slug = 'semi' WHERE namespace_slug = 'global';
    UPDATE skill_suite_bundle_operation SET plan_json = pg_temp.semi_plan(plan_json)
    WHERE plan_json IS DISTINCT FROM pg_temp.semi_plan(plan_json);
    UPDATE skill_suite_bundle_preview
    SET manifest_json = pg_temp.semi_manifest(manifest_json), plan_json = pg_temp.semi_plan(plan_json),
        status = CASE WHEN status = 'PREVIEW_READY' THEN 'EXPIRED' ELSE status END,
        expires_at = CASE WHEN status = 'PREVIEW_READY' THEN LEAST(expires_at, CURRENT_TIMESTAMP) ELSE expires_at END
    WHERE manifest_json IS DISTINCT FROM pg_temp.semi_manifest(manifest_json)
       OR plan_json IS DISTINCT FROM pg_temp.semi_plan(plan_json);
END $$;

DROP FUNCTION pg_temp.semi_manifest(JSONB);
DROP FUNCTION pg_temp.semi_plan(JSONB);
DROP FUNCTION pg_temp.semi_members(JSONB);
DROP FUNCTION pg_temp.semi_coordinate(JSONB);
