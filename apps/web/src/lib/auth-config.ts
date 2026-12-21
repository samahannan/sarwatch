type Env = Record<string, string | undefined>;

/**
 * Whether the browser side of sign-in is set up: `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` is present.
 * The root layout mounts `ClerkProvider` only then (ADR-0003, amended); without it the app boots
 * with no Clerk and every sign-in entry point explains how to enable it. An empty or
 * whitespace-only value counts as absent.
 */
export function isClerkUiConfigured(env: Env = process.env): boolean {
  return !!env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.trim();
}

/**
 * Whether the server side is set up too: both Clerk keys. The proxy runs `clerkMiddleware` and the
 * Watchlist Route Handlers call `auth()` only then; otherwise they answer 503 or do nothing.
 */
export function isClerkConfigured(env: Env = process.env): boolean {
  return isClerkUiConfigured(env) && !!env.CLERK_SECRET_KEY?.trim();
}

/** Body of the 503 the Watchlist API answers when sign-in is not set up. */
export const AUTH_NOT_CONFIGURED = { code: "auth_not_configured" } as const;

export function authNotConfiguredResponse(): Response {
  return Response.json(AUTH_NOT_CONFIGURED, { status: 503 });
}
