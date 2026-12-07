import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

/**
 * DATABASE_URL picks the driver:
 * - postgres://… / postgresql://… → Neon over HTTP (production on Vercel)
 * - pglite:./.pglite              → embedded Postgres in a local folder (development without Neon)
 */
async function createDb(url: string): Promise<Db> {
  if (url.startsWith("pglite:")) {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const client = new PGlite(url.slice("pglite:".length) || "./.pglite");
    return drizzle({ client, schema }) as unknown as Db;
  }
  const { neon } = await import("@neondatabase/serverless");
  const { drizzle } = await import("drizzle-orm/neon-http");
  return drizzle({ client: neon(url), schema }) as unknown as Db;
}

// Kept on globalThis so dev hot-reloads reuse one client (PGlite allows one open instance per folder).
const globalForDb = globalThis as unknown as { __db?: Promise<Db> };

export function getDb(): Promise<Db> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  globalForDb.__db ??= createDb(url);
  return globalForDb.__db;
}

/** Postgres unique_violation, whether or not the driver error is wrapped by Drizzle. */
export function isUniqueViolation(err: unknown): boolean {
  for (let e: unknown = err; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    if ((e as { code?: unknown }).code === "23505") return true;
  }
  return false;
}

export { schema };
