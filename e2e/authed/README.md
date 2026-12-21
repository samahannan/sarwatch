# Authed E2E

The `authed` Playwright project signs in as a dedicated Clerk test user (ADR-0003) and exercises
the Watchlist against the real database. Public specs live in `e2e/public/`.

## Setup

1. In the Clerk dashboard of your development instance, enable **email + password** sign-in
   (User & authentication) and create a user with an email and password that nobody else uses.
2. Put its credentials in the root `.env` (see `.env.example`):
   `E2E_CLERK_USER_EMAIL`, `E2E_CLERK_USER_PASSWORD`. The project also needs
   `CLERK_SECRET_KEY`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` and `DATABASE_URL` (run
   `pnpm db:migrate` once).
3. In CI the same five names are GitHub repository secrets.

If any of the five is missing, the project is skipped and the run prints which ones.

## Running

```sh
pnpm e2e --project=authed
```

`global-setup.ts` fetches a Clerk testing token (`clerkSetup`). Each test calls
`setupClerkTestingToken` and signs in with `clerk.signIn` (password strategy), so no sign-in UI
is driven. The spec deletes the test user's starred Symbols before and after the run, so it is
repeatable; do not use that user for anything else.
