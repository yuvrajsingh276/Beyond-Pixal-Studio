# Deployment and environment setup

## Required server environment

Configure these variables in the hosting provider for the environments you intend to use:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` — server-only; never use a `NEXT_PUBLIC_` prefix.
- `BPS_SESSION_SECRET` — random secret with at least 32 bytes.
- `GEMINI_API_KEY`
- `YOUTUBE_CLIENT_ID` and `YOUTUBE_CLIENT_SECRET` (only if YouTube OAuth is used).
- `YOUTUBE_REDIRECT_URI` (must exactly match the Google OAuth client callback URL).

The `.env.example` file lists variable names only. Do not commit real keys, passwords, OAuth tokens, or production environment files.

## Existing studio passwords

The application stores scrypt password hashes in `public.studio_users.password_hash`. If a user row has a NULL hash, that account can be bootstrapped once using its matching `YUVRAJ_PASSWORD`, `SHUVASHISH_PASSWORD`, or `ADVIT_PASSWORD` server environment variable. Remove the bootstrap variable after that account has successfully signed in and the hash has been stored. Never share passwords in source control or chat.

## Supabase schema history

The active migration history mirrors the schema already applied to the connected project:

1. `20261218163403_initial_schema.sql`
2. `20261218173501_add_password_hash_to_studio_users.sql`

The old 13-table blueprint draft is archived under `supabase/archive/` because its UUID-based `stories` table conflicts with the active text-ID schema. It is not an active migration and must not be applied.

All four active tables have RLS enabled. The application uses the server-only service-role client only after verifying its signed studio session and enforcing ownership in API routes. Do not add public RLS policies or expose the service-role key.

## Deployment workflow

- Work and validate changes on `fix/backend-supabase-gemini-security`.
- The branch is configured in `vercel.json` not to trigger automatic Vercel preview deployments.
- GitHub Actions runs TypeScript, ESLint, and production-build checks without deploying.
- After checks pass, merge the pull request into `main`. The production branch remains enabled and can trigger the final deployment.
