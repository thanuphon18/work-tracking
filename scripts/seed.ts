import "./env";
import { eq } from "drizzle-orm";
import { getDb } from "../src/db";
import { leaveTypes, users } from "../src/db/schema";
import { hashPassword, MIN_PASSWORD } from "../src/lib/password";

// Defaults follow the Thai Labour Protection Act minimums; HR can change them per person.
const DEFAULT_LEAVE_TYPES = [
  { name: "ลาพักร้อน", defaultQuota: 6, sortOrder: 1 },
  { name: "ลาป่วย", defaultQuota: 30, sortOrder: 2 },
  { name: "ลากิจ", defaultQuota: 3, sortOrder: 3 },
];

async function main() {
  const db = await getDb();

  const existingTypes = await db.select({ id: leaveTypes.id }).from(leaveTypes).limit(1);
  if (existingTypes.length === 0) {
    await db.insert(leaveTypes).values(DEFAULT_LEAVE_TYPES);
    console.log(`Created ${DEFAULT_LEAVE_TYPES.length} leave types.`);
  }

  const admins = await db.select({ id: users.id }).from(users).where(eq(users.role, "admin")).limit(1);
  if (admins.length === 0) {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    const name = process.env.ADMIN_NAME?.trim() || "HR";
    if (!email || !password || password.length < MIN_PASSWORD) {
      throw new Error(`Set ADMIN_EMAIL and ADMIN_PASSWORD (at least ${MIN_PASSWORD} characters) to create the first HR account.`);
    }
    await db.insert(users).values({ email, name, role: "admin", passwordHash: await hashPassword(password) });
    console.log(`Created HR account ${email}.`);
  }
  console.log("Seed done.");
}

main().then(
  () => process.exit(0),
  (err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  },
);
