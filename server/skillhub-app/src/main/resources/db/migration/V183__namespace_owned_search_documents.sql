-- Namespace-owned Skills have no individual owner (V139), even when a maintainer exists.
ALTER TABLE skill_search_document ALTER COLUMN owner_id DROP NOT NULL;

-- An earlier ownership change may have committed while its asynchronous reindex failed.
UPDATE skill_search_document d
SET owner_id = NULL
FROM skill s
WHERE d.skill_id = s.id
  AND s.ownership_type = 'NAMESPACE'
  AND d.owner_id IS NOT NULL;
