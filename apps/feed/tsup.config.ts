import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/main.ts"],
  format: ["esm"],
  target: "node22",
  platform: "node",
  outDir: "dist",
  clean: true,
  // @sarwatch/protocol ships TypeScript source, so it must be bundled; `ws` stays a runtime
  // dependency (declared in package.json) and is installed on the deploy target.
  noExternal: ["@sarwatch/protocol"],
});
