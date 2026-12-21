import "server-only";

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

type Db = ReturnType<typeof createDb>;

function createDb() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  return drizzle(neon(url), { schema });
}

let db: Db | undefined;

/** The Drizzle client, created on first use so importing this module never needs `DATABASE_URL`. */
export function getDb(): Db {
  db ??= createDb();
  return db;
}
