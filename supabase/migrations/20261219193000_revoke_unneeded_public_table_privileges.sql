-- Restrict direct Data API table capabilities for the studio's server-only data model.
-- All application reads/writes go through signed server routes using service_role.
-- Keep service_role grants intact; do not add anon/authenticated CRUD policies.

REVOKE ALL PRIVILEGES
  ON TABLE
    public.studio_users,
    public.stories,
    public.story_blueprints,
    public.activity_logs
  FROM anon, authenticated;

-- Supabase projects may create public tables as either postgres or supabase_admin.
-- Remove all schema-scoped default table grants for API-facing roles for both owners.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE ALL PRIVILEGES ON TABLES FROM anon, authenticated;

ALTER DEFAULT PRIVILEGES FOR ROLE supabase_admin IN SCHEMA public
  REVOKE ALL PRIVILEGES ON TABLES FROM anon, authenticated;

-- Support joins/deletes and FK checks on the activity log actor relationship.
CREATE INDEX IF NOT EXISTS idx_activity_logs_actor
  ON public.activity_logs(actor);
