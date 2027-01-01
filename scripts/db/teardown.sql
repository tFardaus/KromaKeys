-- Removes every KromaKeys database object from the shared Supabase project.
-- DESTRUCTIVE: deletes all KromaKeys data. Take a backup first:
--   pg_dump --schema=kromakeys "<session pooler url>" > kromakeys-backup.sql
-- Also delete the `kromakeys-media` storage bucket in the Supabase dashboard.

DROP SCHEMA IF EXISTS kromakeys CASCADE;
DROP ROLE IF EXISTS kromakeys_app;
