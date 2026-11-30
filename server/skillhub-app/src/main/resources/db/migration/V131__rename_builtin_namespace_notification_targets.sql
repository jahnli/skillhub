-- Historical notification targets are live navigation data, not audit records.
-- body_json is TEXT; preserve malformed JSON and unrelated payloads verbatim.
CREATE FUNCTION pg_temp.semi_notification_body(value TEXT) RETURNS TEXT
LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
    body JSONB;
BEGIN
    BEGIN
        body := value::JSONB;
    EXCEPTION WHEN invalid_text_representation THEN
        RETURN value;
    END;
    IF jsonb_typeof(body) = 'object' AND body ->> 'namespace' = 'global' THEN
        RETURN jsonb_set(body, '{namespace}', '"semi"'::JSONB)::TEXT;
    END IF;
    RETURN value;
END;
$$;

UPDATE notification SET body_json = pg_temp.semi_notification_body(body_json)
WHERE body_json IS DISTINCT FROM pg_temp.semi_notification_body(body_json);

DROP FUNCTION pg_temp.semi_notification_body(TEXT);
