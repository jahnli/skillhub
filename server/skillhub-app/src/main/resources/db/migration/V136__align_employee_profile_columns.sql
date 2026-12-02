-- Some installations already renamed these columns manually. Keep other historical columns intact.
LOCK TABLE user_account IN ACCESS EXCLUSIVE MODE;

DO $$
DECLARE
    mapping record;
    has_old boolean;
    has_new boolean;
    conflicting_values boolean;
BEGIN
    FOR mapping IN SELECT * FROM (VALUES
        ('casdoor_job_level', 'job_level'),
        ('casdoor_hire_date', 'hire_date'),
        ('casdoor_job_description', 'job_description'),
        ('casdoor_external_user_id', 'external_user_id'),
        ('casdoor_open_id', 'open_id'),
        ('casdoor_bio', 'bio'),
        ('casdoor_gender', 'gender'),
        ('casdoor_birthday', 'birthday'),
        ('casdoor_ethnicity', 'ethnicity'),
        ('casdoor_id', 'oidc_id'),
        ('casdoor_department_value', 'department_value')
    ) AS names(old_name, new_name) LOOP
        SELECT count(*) FILTER (WHERE attname = mapping.old_name) > 0,
               count(*) FILTER (WHERE attname = mapping.new_name) > 0
          INTO has_old, has_new
          FROM pg_attribute
         WHERE attrelid = 'user_account'::regclass AND NOT attisdropped;

        IF has_old AND has_new THEN
            EXECUTE format('SELECT EXISTS (SELECT FROM user_account WHERE %1$I IS NOT NULL AND %2$I IS NOT NULL AND %1$I IS DISTINCT FROM %2$I)',
                           mapping.old_name, mapping.new_name) INTO conflicting_values;
            IF conflicting_values THEN
                RAISE EXCEPTION 'Conflicting employee profile values in user_account.% and %', mapping.old_name, mapping.new_name;
            END IF;
            EXECUTE format('UPDATE user_account SET %1$I = %2$I WHERE %1$I IS NULL AND %2$I IS NOT NULL',
                           mapping.new_name, mapping.old_name);
        ELSIF has_old THEN
            EXECUTE format('ALTER TABLE user_account RENAME COLUMN %I TO %I', mapping.old_name, mapping.new_name);
        ELSIF NOT has_new THEN
            RAISE EXCEPTION 'Missing employee profile columns user_account.% and %', mapping.old_name, mapping.new_name;
        END IF;
    END LOOP;
END $$;
