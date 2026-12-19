-- Add server-side password hashes for the fixed studio accounts.
-- Password values are never stored in plaintext.
ALTER TABLE public.studio_users
  ADD COLUMN IF NOT EXISTS password_hash text;
