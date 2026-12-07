import { defineConfig } from "drizzle-kit";

// Only used by `npm run db:generate`, which writes SQL migrations to ./drizzle
// from the schema. Migrations are applied by scripts/migrate.ts.
export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema.ts",
  out: "./drizzle",
});
