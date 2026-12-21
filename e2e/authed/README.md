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
`setupClerkTestingToken` and then signs in through Clerk's browser API in `signIn()` of
`watchlist.spec.ts`: first the password, then, when Clerk answers `needs_client_trust` or
`needs_second_factor`, an email-code second factor with Clerk's fixed test code `424242`. No sign-in
UI is driven. The spec deletes the test user's starred Symbols before and after the run, so it is
repeatable; do not use that user for anything else.

Requirements on the Clerk side:

- The user's email must contain `+clerk_test` (for example `ci+clerk_test@example.com`). Clerk
  then accepts `424242` as the verification code and sends no real email.
- Client Trust may be on for the instance. A fresh browser is a new device, so Clerk asks for the
  email code after the password; the flow above handles it.
- `email_code` must be an allowed second factor (User & authentication), or the code step fails.

In CI the project runs in its own job (`e2e-authed`) with a concurrency group, so two runs never
sign in as the same test user at the same time.

## When the variables are missing

The project is always defined, so `pnpm e2e --project=authed` never fails on an unknown project. Without the variables above it matches no tests and prints a skip notice; add `--pass-with-no-tests` to exit 0. In CI the `e2e-authed` job checks the five values first and skips every later step with a notice, so pull requests from forks (which receive no secrets) stay green.
