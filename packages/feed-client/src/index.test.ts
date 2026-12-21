import { describe, expect, it } from "vitest";
import { FEED_CLIENT_PACKAGE } from "./index";

describe("@sarwatch/feed-client", () => {
  it("exports its placeholder", () => {
    expect(FEED_CLIENT_PACKAGE).toBe("@sarwatch/feed-client");
  });
});
