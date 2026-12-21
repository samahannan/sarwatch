type Env = Record<string, string | undefined>;

/**
 * Whether sign-in is set up (ADR-0003, amended): the Clerk publishable key, the Clerk secret key
 * and `DATABASE_URL` are all present. Empty or whitespace-only values count as absent.
 *
 * It is the single switch. The root layout (a server component) computes it and passes only the
 * boolean to the browser, which mounts `ClerkProvider` when true; the proxy runs `clerkMiddleware`
 * and the Watchlist Route Handlers call `auth()` only when true. Otherwise the app boots without
 * Clerk, every sign-in entry point explains how to enable it, and the Watchlist API answers 503.
 */
export function isAuthConfigured(env: Env = process.env): boolean {
  return ["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "CLERK_SECRET_KEY", "DATABASE_URL"].every(
    (key) => !!env[key]?.trim(),
  );
}
/** Body of the 503 the Watchlist API answers when sign-in is not set up. */
export const AUTH_NOT_CONFIGURED = { code: "auth_not_configured" } as const;

export function authNotConfiguredResponse(): Response {
  return Response.json(AUTH_NOT_CONFIGURED, { status: 503 });
}
