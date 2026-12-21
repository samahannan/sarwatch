import type { AddressInfo } from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import { createFeedServer, DEFAULT_PORT, resolvePort } from "./server.js";

describe("resolvePort", () => {
  it("honours PORT and falls back to 4000", () => {
    expect(resolvePort("5123")).toBe(5123);
    expect(resolvePort(undefined)).toBe(DEFAULT_PORT);
    expect(resolvePort("nope")).toBe(4000);
  });
});

describe("feed server", () => {
  const server = createFeedServer();

  afterEach(() => {
    server.close();
  });

  it("answers GET /health with {ok:true}", async () => {
    await new Promise<void>((resolve) => server.listen(0, resolve));
    const { port } = server.address() as AddressInfo;
    const res = await fetch(`http://localhost:${port}/health`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
  });
});
