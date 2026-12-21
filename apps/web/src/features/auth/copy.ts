/** The "sign-in is not set up" explanation, in one place (dialog and README agree with it). */
export const SIGN_IN_UNAVAILABLE = {
  title: "Sign-in isn't set up",
  body: "This copy of Sarwatch runs without accounts, so you can browse every stock but not star any. To turn sign-in on, add NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, CLERK_SECRET_KEY and DATABASE_URL to your .env file, then restart the app (or rebuild it).",
  envNames: ["NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", "CLERK_SECRET_KEY", "DATABASE_URL"],
  linkLabel: "Read the setup steps in the README",
  linkHref: "https://github.com/samahannan/sarwatch#enable-sign-in-and-watchlists",
  close: "Got it",
} as const;
