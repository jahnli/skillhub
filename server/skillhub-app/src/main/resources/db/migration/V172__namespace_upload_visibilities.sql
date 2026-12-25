-- Existing namespaces keep all upload choices, subject to the uploader's permissions.
ALTER TABLE namespace ADD COLUMN upload_visibilities JSONB;
