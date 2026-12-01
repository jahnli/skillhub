ALTER TABLE user_account
    ADD COLUMN casdoor_username text,
    ADD COLUMN casdoor_job_level text,
    ADD COLUMN casdoor_hire_date text,
    ADD COLUMN casdoor_job_description text,
    ADD COLUMN casdoor_external_user_id text,
    ADD COLUMN casdoor_open_id text,
    ADD COLUMN casdoor_bio text,
    ADD COLUMN casdoor_gender text,
    ADD COLUMN casdoor_birthday text,
    ADD COLUMN casdoor_ethnicity text,
    ADD COLUMN casdoor_given_name text,
    ADD COLUMN casdoor_family_name text,
    ADD COLUMN casdoor_education text,
    ADD COLUMN casdoor_language text,
    ADD COLUMN casdoor_title text,
    ADD COLUMN casdoor_homepage text,
    ADD COLUMN casdoor_avatar_cover text,
    ADD COLUMN casdoor_signup_application text,
    ADD COLUMN casdoor_register_type text,
    ADD COLUMN casdoor_register_source text,
    ADD COLUMN casdoor_id text,
    ADD COLUMN casdoor_type text,
    ADD COLUMN casdoor_tag text,
    ADD COLUMN casdoor_groups text array,
    ADD COLUMN casdoor_department_value jsonb;

-- Stop before retiring the old column if any release added fields we cannot move losslessly.
DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM user_account
        WHERE casdoor_profile - ARRAY[
            'username', 'jobLevel', 'hireDate', 'jobDescription', 'externalUserId',
            'openId', 'bio', 'gender', 'birthday', 'ethnicity',
            'givenName', 'familyName', 'education', 'language', 'title',
            'homepage', 'avatarCover', 'signupApplication', 'registerType', 'registerSource',
            'id', 'type', 'tag', 'groups', 'departmentValue'
        ]::text[] <> '{}'::jsonb
    ) THEN
        RAISE EXCEPTION 'Unmapped fields in user_account.casdoor_profile; review them before migration';
    END IF;
END $$;

UPDATE user_account
SET casdoor_username = casdoor_profile ->> 'username',
    casdoor_job_level = casdoor_profile ->> 'jobLevel',
    casdoor_hire_date = casdoor_profile ->> 'hireDate',
    casdoor_job_description = casdoor_profile ->> 'jobDescription',
    casdoor_external_user_id = casdoor_profile ->> 'externalUserId',
    casdoor_open_id = casdoor_profile ->> 'openId',
    casdoor_bio = casdoor_profile ->> 'bio',
    casdoor_gender = casdoor_profile ->> 'gender',
    casdoor_birthday = casdoor_profile ->> 'birthday',
    casdoor_ethnicity = casdoor_profile ->> 'ethnicity',
    casdoor_given_name = casdoor_profile ->> 'givenName',
    casdoor_family_name = casdoor_profile ->> 'familyName',
    casdoor_education = casdoor_profile ->> 'education',
    casdoor_language = casdoor_profile ->> 'language',
    casdoor_title = casdoor_profile ->> 'title',
    casdoor_homepage = casdoor_profile ->> 'homepage',
    casdoor_avatar_cover = casdoor_profile ->> 'avatarCover',
    casdoor_signup_application = casdoor_profile ->> 'signupApplication',
    casdoor_register_type = casdoor_profile ->> 'registerType',
    casdoor_register_source = casdoor_profile ->> 'registerSource',
    casdoor_id = casdoor_profile ->> 'id',
    casdoor_type = casdoor_profile ->> 'type',
    casdoor_tag = casdoor_profile ->> 'tag',
    casdoor_groups = CASE WHEN casdoor_profile -> 'groups' IS NOT NULL THEN
        ARRAY(SELECT jsonb_array_elements_text(casdoor_profile -> 'groups')) END,
    casdoor_department_value = casdoor_profile -> 'departmentValue'
WHERE casdoor_profile IS NOT NULL;

ALTER TABLE user_account DROP COLUMN casdoor_profile;
