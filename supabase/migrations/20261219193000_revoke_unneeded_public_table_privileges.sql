-- Restrict direct Data API table capabilities for the studio's server-only data model.
-- All application reads/writes go through signed server routes using service_role.
-- Keep service_role grants intact; do not add anon/authenticated CRUD policies.

REVOKE TRUNCATE, REFERENCES, TRIGGER
  ON TABLE
    public.studio_users,
    public.stories,
    public.story_blueprints,
    public.activity_logs
  FROM anon, authenticated;

-- Future tables created by the migration owner (postgres) must not inherit
-- these capabilities for API-facing roles.
ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public
  REVOKE TRUNCATE, REFERENCES, TRIGGER ON TABLES FROM anon, authenticated;

-- Support joins/deletes and FK checks on the activity log actor relationship.
CREATE INDEX IF NOT EXISTS idx_activity_logs_actor
  ON public.activity_logs(actor);
