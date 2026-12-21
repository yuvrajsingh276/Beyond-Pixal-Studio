# Beyond Pixels Studio — final QA

## Run in GitHub Actions only
The Studio validation workflow checks regression tests, Next type generation, TypeScript, ESLint, production build and an isolated Chromium smoke test. It generates disposable local credentials; no production secrets or Supabase connection are required. Screenshots are uploaded as an Actions artifact. Automatic Vercel deployments remain disabled in `vercel.json`.

## Browser smoke coverage
- Signed session login and logout, wrong-password rejection, unauthenticated API rejection.
- Mobile calendar scheduling, accessible dialog dismissal, navigation, overflow check.
- Production stage movement, task completion and reload persistence.
- Manual video review and completed archive.
- Reports on desktop and member UI/permission checks, including forbidden cross-account password reset.

## Before any release
- Review screenshots at 390px and 1440px; manually test a real Android phone, touchscreen and keyboard.
- Use an isolated test Supabase project to verify cloud save, reload, cross-account authorization, task updates and simultaneous edits. Do not use production records for test fixtures.
- Verify actual YouTube integrations with a dedicated test channel if authorized.
- Review shared-browser local storage isolation, distributed login rate limiting, session lifecycle and concurrent cloud updates. Local history is not a server audit log. Do not treat the local smoke tests as a full security audit.
- Merge the stacked pull requests in dependency order only after review; no Vercel deployment is part of this workflow.
