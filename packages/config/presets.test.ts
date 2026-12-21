import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (file: string) => JSON.parse(readFileSync(new URL(file, import.meta.url), "utf8"));

describe("shared presets", () => {
  it("enables the recommended rules and the react, next and a11y groups in the Biome preset", () => {
    const biome = read("./biome.base.json");
    expect(biome.linter.rules.preset).toBe("recommended");
    expect(biome.linter.rules.a11y.preset).toBe("recommended");
    expect(biome.linter.domains).toMatchObject({ react: "recommended", next: "recommended" });
  });

  it("keeps the base tsconfig strict", () => {
    expect(read("./tsconfig.base.json").compilerOptions.strict).toBe(true);
  });
});
