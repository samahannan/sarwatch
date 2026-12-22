/** The explanation shown when sign-in has no keys, in one place (dialog and README agree with it). */
export const SIGN_IN_UNAVAILABLE = {
  title: "Add the API keys to enable sign-in",
  body: "To turn sign-in on, add NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY and DATABASE_URL to your .env file, then restart pnpm dev. For a production build, rebuild it: the stock pages are prerendered with the setting baked in.",
  envNames: ["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "CLERK_SECRET_KEY", "DATABASE_URL"],
  linkLabel: "Read the setup steps in the README",
  linkHref: "https://github.com/samahannan/sarwatch#enable-sign-in-and-watchlists",
  close: "Got it",
} as const;
