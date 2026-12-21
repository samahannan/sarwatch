import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AuthProvider, useAppAuth } from "./auth-provider";
import { SIGN_IN_UNAVAILABLE } from "./copy";

const clerkOpenSignIn = vi.fn();
vi.mock("@clerk/nextjs", () => ({
  useAuth: () => ({ isLoaded: true, isSignedIn: false, userId: null }),
  useClerk: () => ({ openSignIn: clerkOpenSignIn }),
}));

function SignInProbe() {
  const { isLoaded, isSignedIn, configured, openSignIn } = useAppAuth();
  return (
    <button type="button" onClick={openSignIn}>
      Sign in ({String(isLoaded)}, {String(isSignedIn)}, {String(configured)})
    </button>
  );
}

describe("AuthProvider without Clerk keys", () => {
  it("is loaded and signed out, and opens an accessible explanation instead of Clerk", async () => {
    clerkOpenSignIn.mockClear();
    render(
      <AuthProvider configured={false}>
        <SignInProbe />
      </AuthProvider>,
    );
    expect(screen.queryByRole("dialog")).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: /Sign in \(true, false, false\)/ }));

    const dialog = await screen.findByRole("dialog", { name: SIGN_IN_UNAVAILABLE.title });
    expect(dialog).toHaveAccessibleDescription(SIGN_IN_UNAVAILABLE.body);
    for (const name of SIGN_IN_UNAVAILABLE.envNames) expect(dialog).toHaveTextContent(name);
    expect(screen.getByRole("link", { name: SIGN_IN_UNAVAILABLE.linkLabel })).toHaveAttribute(
      "href",
      SIGN_IN_UNAVAILABLE.linkHref,
    );
    expect(clerkOpenSignIn).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: SIGN_IN_UNAVAILABLE.close }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

describe("AuthProvider with Clerk keys", () => {
  it("passes Clerk's state through and opens Clerk's modal", async () => {
    clerkOpenSignIn.mockClear();
    render(
      <AuthProvider configured>
        <SignInProbe />
      </AuthProvider>,
    );
    await userEvent.click(screen.getByRole("button", { name: /Sign in \(true, false, true\)/ }));
    expect(clerkOpenSignIn).toHaveBeenCalledOnce();
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
