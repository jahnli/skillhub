-- Use the same address and revision semantics as UserAccount.setEmail.
WITH directory_email AS (
    SELECT id, NULLIF(lower(btrim(casdoor_profile ->> 'companyEmail')), '') AS address
    FROM user_account
    WHERE jsonb_typeof(casdoor_profile -> 'companyEmail') = 'string'
)
UPDATE user_account AS u
SET email = COALESCE(d.address, u.email),
    email_revision = u.email_revision + CASE
        WHEN d.address IS NOT NULL AND d.address IS DISTINCT FROM NULLIF(lower(btrim(u.email)), '') THEN 1
        ELSE 0 END,
    casdoor_profile = u.casdoor_profile - 'companyEmail',
    updated_at = CURRENT_TIMESTAMP
FROM directory_email AS d
WHERE u.id = d.id AND (d.address IS NULL OR length(d.address) <= 256);
