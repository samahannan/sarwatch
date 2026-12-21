# @sarwatch/config

Shared tooling presets for the monorepo: the base and Node TypeScript configs (`tsconfig.base.json`, `tsconfig.node.json`) and the Biome preset (`biome.base.json`) that the root `biome.json` extends. It contains no runtime code and no React or DOM dependency.

Consumers extend the presets by name: `"extends": "@sarwatch/config/tsconfig.node.json"` (feed, packages) or `tsconfig.base.json`, and the root `biome.json` extends `biome.base.json`.
