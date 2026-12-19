-- This project uses server-only access through signed API routes and service_role.
-- Remove every direct table privilege from public API roles; preserve service_role.
REVOKE ALL PRIVILEGES
  ON TABLE
    public.studio_users,
    public.stories,
    public.story_blueprints,
    public.activity_logs
  FROM anon, authenticated;

-- Support joins/deletes and FK checks on the activity log actor relationship.
CREATE INDEX IF NOT EXISTS idx_activity_logs_actor
  ON public.activity_logs(actor);
