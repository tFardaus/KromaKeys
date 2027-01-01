-- One-time setup of KromaKeys inside a shared Supabase project (design.md Q1).
-- Run as the project's postgres role, e.g.:
--   npx supabase db query --remote=<ref> -f <copy of this file with the password filled in>
-- Replace __APP_PASSWORD__ in a temporary copy only. Never commit the password.

-- Login role used by the app, migrations, and seed. No access to other schemas.
CREATE ROLE kromakeys_app WITH LOGIN PASSWORD '__APP_PASSWORD__'
  NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS
  CONNECTION LIMIT 30;

-- Postgres 16+ gives the creating role only ADMIN OPTION on a new role. Membership with SET
-- is needed to hand it a schema, and lets postgres drop the schema later (teardown.sql).
GRANT kromakeys_app TO postgres WITH SET TRUE, INHERIT FALSE;

-- Dedicated schema owned by the app role.
CREATE SCHEMA kromakeys AUTHORIZATION kromakeys_app;

ALTER ROLE kromakeys_app SET search_path = kromakeys;
ALTER ROLE kromakeys_app SET statement_timeout = '15s';
ALTER ROLE kromakeys_app SET idle_in_transaction_session_timeout = '30s';

-- Notes on isolation:
-- * Supabase's default privileges grant public-schema tables to anon, authenticated and
--   service_role only, never to PUBLIC, so kromakeys_app can't read handscript-ai tables.
-- * Objects created by kromakeys_app get no grants for other roles. The init migration
--   still enables RLS and revokes anon/authenticated as a second guard.
-- * The kromakeys schema is not in the Data API's exposed schemas.

-- Verify (expect zero rows):
--   SELECT table_schema, table_name FROM information_schema.role_table_grants
--   WHERE grantee = 'kromakeys_app' AND table_schema <> 'kromakeys';
