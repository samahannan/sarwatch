import { describe, expect, it } from "vitest";
import { authNotConfiguredResponse, isClerkConfigured, isClerkUiConfigured } from "./auth-config";

describe("isClerkConfigured", () => {
  const both = { NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_test_x", CLERK_SECRET_KEY: "sk_test_x" };

  it("is true with both keys", () => {
    expect(isClerkConfigured(both)).toBe(true);
  });

  it.each([
    ["no keys", {}],
    ["empty keys", { NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "", CLERK_SECRET_KEY: "" }],
    ["only the publishable key", { NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_test_x" }],
    ["only the secret key", { CLERK_SECRET_KEY: "sk_test_x" }],
    ["whitespace", { ...both, CLERK_SECRET_KEY: "  " }],
  ])("is false with %s", (_name, env) => {
    expect(isClerkConfigured(env)).toBe(false);
  });
});

describe("isClerkUiConfigured", () => {
  it("needs only the publishable key", () => {
    expect(isClerkUiConfigured({ NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_test_x" })).toBe(true);
    expect(isClerkUiConfigured({ CLERK_SECRET_KEY: "sk_test_x" })).toBe(false);
    expect(isClerkUiConfigured({ NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: " " })).toBe(false);
  });
});

describe("authNotConfiguredResponse", () => {
  it("is a 503 with the auth_not_configured code", async () => {
    const res = authNotConfiguredResponse();
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ code: "auth_not_configured" });
  });
});
