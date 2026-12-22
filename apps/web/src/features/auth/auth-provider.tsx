"use client";

import { useAuth, useClerk } from "@clerk/nextjs";
import type { ReactNode } from "react";
import { createContext, useContext, useMemo, useState } from "react";
import { SignInUnavailableDialog } from "./sign-in-unavailable-dialog";

export interface AppAuth {
  /** False only while Clerk is still loading. Without Clerk keys it is true from the start. */
  isLoaded: boolean;
  /** `undefined` while loading. */
  isSignedIn: boolean | undefined;
  userId: string | null | undefined;
  /** True when Clerk is set up. False means `openSignIn` explains how to enable it. */
  configured: boolean;
  /** Clerk's sign-in modal, or the "add the api keys to enable sign-in" dialog without Clerk keys. */
  openSignIn: () => void;
}

const AuthContext = createContext<AppAuth | null>(null);

/** Auth state for every component that needs it, whether or not Clerk is set up. */
export function useAppAuth(): AppAuth {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAppAuth needs an <AuthProvider>");
  return value;
}

/**
 * `configured` comes from the server (`isAuthConfigured`); when true the tree must already be
 * inside `<ClerkProvider>`. Components never import Clerk's hooks directly, so none of them
 * break when the keys are absent.
 */
export function AuthProvider({
  configured,
  children,
}: {
  configured: boolean;
  children: ReactNode;
}) {
  return configured ? <ClerkAuth>{children}</ClerkAuth> : <NoAuth>{children}</NoAuth>;
}

function ClerkAuth({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn, userId } = useAuth();
  const clerk = useClerk();
  const value = useMemo<AppAuth>(
    () => ({
      isLoaded,
      isSignedIn,
      userId,
      configured: true,
      openSignIn: () => clerk.openSignIn(),
    }),
    [isLoaded, isSignedIn, userId, clerk],
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

function NoAuth({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const value = useMemo<AppAuth>(
    () => ({
      isLoaded: true,
      isSignedIn: false,
      userId: null,
      configured: false,
      openSignIn: () => setOpen(true),
    }),
    [],
  );
  return (
    <AuthContext.Provider value={value}>
      {children}
      <SignInUnavailableDialog open={open} onOpenChange={setOpen} />
    </AuthContext.Provider>
  );
}
