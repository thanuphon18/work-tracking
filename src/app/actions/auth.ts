"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import * as z from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { createSession, deleteSession, requireUser } from "@/lib/auth";
import { hashPassword, MIN_PASSWORD, verifyPassword } from "@/lib/password";

/**
 * `values` echoes text fields back on error: React resets a form after its action runs,
 * so inputs use them as defaultValue to keep what the user typed.
 */
export type FormState = { error?: string; success?: string; values?: Record<string, string> } | undefined;

// Compared against when the email is unknown, so both cases take the same time.
const DUMMY_HASH = "$2b$12$TUgUo5Q1ZuX5ziyIncwYyOW77J0yQR1nIhVKKrr6AIfKghxrSvwMS";

const LoginSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email()),
  password: z.string().min(1),
});

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = LoginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  const values = { email: String(formData.get("email") ?? "") };
  if (!parsed.success) return { error: "กรุณากรอกอีเมลและรหัสผ่าน", values };

  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.email, parsed.data.email)).limit(1);
  const valid = await verifyPassword(parsed.data.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !valid || !user.active) return { error: "อีเมลหรือรหัสผ่านไม่ถูกต้อง", values };

  await createSession(user.id);
  redirect("/");
}

export async function logout(): Promise<void> {
  await deleteSession();
  redirect("/login");
}

export async function changePassword(_: FormState, formData: FormData): Promise<FormState> {
  const me = await requireUser();
  const current = String(formData.get("current") ?? "");
  const next = String(formData.get("next") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (next.length < MIN_PASSWORD) return { error: `รหัสผ่านใหม่ต้องมีอย่างน้อย ${MIN_PASSWORD} ตัวอักษร` };
  if (next !== confirm) return { error: "ยืนยันรหัสผ่านใหม่ไม่ตรงกัน" };

  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.id, me.id)).limit(1);
  if (!user || !(await verifyPassword(current, user.passwordHash))) return { error: "รหัสผ่านปัจจุบันไม่ถูกต้อง" };

  await db.update(users).set({ passwordHash: await hashPassword(next) }).where(eq(users.id, me.id));
  return { success: "เปลี่ยนรหัสผ่านแล้ว" };
}
