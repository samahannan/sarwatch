import { describe, expect, it } from "vitest";
import { authNotConfiguredResponse, isAuthConfigured } from "./auth-config";

describe("isAuthConfigured", () => {
  const all = {
    NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_test_x",
    CLERK_SECRET_KEY: "sk_test_x",
    DATABASE_URL: "postgres://x",
  };

  it("is true with the publishable key, the secret key and the database URL", () => {
    expect(isAuthConfigured(all)).toBe(true);
  });

  it.each([
    ["nothing", {}],
    [
      "empty values",
      { NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "", CLERK_SECRET_KEY: "", DATABASE_URL: "" },
    ],
    ["no publishable key", { ...all, NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: undefined }],
    ["no secret key", { ...all, CLERK_SECRET_KEY: undefined }],
    ["no database URL", { ...all, DATABASE_URL: undefined }],
    ["whitespace", { ...all, CLERK_SECRET_KEY: "  " }],
  ])("is false with %s", (_name, env) => {
    expect(isAuthConfigured(env)).toBe(false);
  });
});

describe("authNotConfiguredResponse", () => {
  it("is a 503 with the auth_not_configured code", async () => {
    const res = authNotConfiguredResponse();
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ code: "auth_not_configured" });
  });
});
