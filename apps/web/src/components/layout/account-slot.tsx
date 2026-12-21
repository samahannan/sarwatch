"use client";

import { SignInButton, UserButton, useAuth } from "@clerk/nextjs";

/** 32px `fill` disc inside a 44px hit area (handoff 5.1). */
const userButtonAppearance = {
  elements: {
    userButtonBox: { width: 44, height: 44, justifyContent: "center" },
    userButtonTrigger: { width: 44, height: 44, borderRadius: 9999 },
    userButtonAvatarBox: { width: 32, height: 32, backgroundColor: "var(--fill)" },
  },
} as const;

/**
 * Signed out: a yellow "Sign in" button that opens Clerk's modal. Signed in: Clerk's account button.
 * A 44px placeholder holds the place until Clerk has loaded, so the app bar does not shift.
 */
export function AccountSlot() {
  const { isLoaded, isSignedIn } = useAuth();

  if (!isLoaded) return <span aria-hidden="true" className="inline-block size-11" />;
  if (isSignedIn) return <UserButton appearance={userButtonAppearance} />;
  return (
    <SignInButton mode="modal">
      <button
        type="button"
        className="type-small inline-flex min-h-11 items-center rounded-md bg-blue px-4 text-on-blue"
      >
        Sign in
      </button>
    </SignInButton>
  );
}
