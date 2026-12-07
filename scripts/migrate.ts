import "./env";
import { getDb } from "../src/db";

async function main() {
  const url = process.env.DATABASE_URL ?? "";
  const db = await getDb();
  const migrationsFolder = "./drizzle";
  if (url.startsWith("pglite:")) {
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    await migrate(db as never, { migrationsFolder });
  } else {
    const { migrate } = await import("drizzle-orm/neon-http/migrator");
    await migrate(db as never, { migrationsFolder });
  }
  console.log("Migrations applied.");
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err);
    process.exit(1);
  },
);
