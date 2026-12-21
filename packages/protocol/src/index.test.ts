import { describe, expect, it } from "vitest";
import { PROTOCOL_PACKAGE } from "./index";

describe("@sarwatch/protocol", () => {
  it("exports its placeholder", () => {
    expect(PROTOCOL_PACKAGE).toBe("@sarwatch/protocol");
  });
});
