import { resolve } from "node:path";
import { loadEnvConfig } from "@next/env";
import { defineConfig } from "drizzle-kit";

// DATABASE_URL lives in the root `.env`; drizzle-kit runs from apps/web.
loadEnvConfig(resolve(process.cwd(), "../.."));

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
