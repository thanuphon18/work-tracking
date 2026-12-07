"use server";

import { revalidatePath } from "next/cache";
import { and, eq, inArray } from "drizzle-orm";
import * as z from "zod";
import { getDb, isUniqueViolation } from "@/db";
import { leaveQuotas, leaveRequests, sessions, users } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { formatDays } from "@/lib/leave-days";
import { hashPassword, MIN_PASSWORD } from "@/lib/password";
import { getLeaveBalances } from "@/lib/queries";
import type { FormState } from "./auth";

const ReviewSchema = z.object({
  id: z.uuid(),
  decision: z.enum(["approved", "rejected"]),
  note: z.string().trim().max(500).optional(),
});

export async function reviewLeave(_: FormState, formData: FormData): Promise<FormState> {
  const admin = await requireAdmin();
  const parsed = ReviewSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "ข้อมูลไม่ถูกต้อง" };
  const { id, decision, note } = parsed.data;

  const db = await getDb();
  const [req] = await db.select().from(leaveRequests).where(eq(leaveRequests.id, id)).limit(1);
  if (!req || req.status !== "pending") return { error: "คำขอนี้ถูกดำเนินการไปแล้ว" };

  if (decision === "approved") {
    const balance = (await getLeaveBalances([req.userId], Number(req.startDate.slice(0, 4))))
      .get(req.userId)
      ?.find((b) => b.leaveTypeId === req.leaveTypeId);
    if (balance?.remaining != null && req.days > balance.remaining) {
      return { error: `วันลาคงเหลือ ${formatDays(balance.remaining)} ไม่พอสำหรับ ${formatDays(req.days)} — เพิ่มโควต้าก่อน หรือปฏิเสธคำขอ` };
    }
  }

  // Conditional on still pending, so two reviewers can't both act on it.
  const updated = await db
    .update(leaveRequests)
    .set({ status: decision, reviewedBy: admin.id, reviewedAt: new Date(), reviewNote: note || null })
    .where(and(eq(leaveRequests.id, id), eq(leaveRequests.status, "pending")))
    .returning({ id: leaveRequests.id });
  if (updated.length === 0) return { error: "คำขอนี้ถูกดำเนินการไปแล้ว" };

  revalidatePath("/", "layout");
  return { success: decision === "approved" ? "อนุมัติแล้ว" : "ปฏิเสธแล้ว" };
}

/** HR can cancel a pending or approved request, e.g. one approved by mistake. */
export async function adminCancelLeave(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = z.uuid().parse(formData.get("id"));
  const db = await getDb();
  await db
    .update(leaveRequests)
    .set({ status: "cancelled", reviewedBy: admin.id, reviewedAt: new Date() })
    .where(and(eq(leaveRequests.id, id), inArray(leaveRequests.status, ["pending", "approved"])));
  revalidatePath("/", "layout");
}

const CreateUserSchema = z.object({
  name: z.string().trim().min(1, "กรุณากรอกชื่อ").max(100),
  email: z.string().trim().toLowerCase().pipe(z.email("อีเมลไม่ถูกต้อง")),
  password: z.string().min(MIN_PASSWORD, `รหัสผ่านต้องมีอย่างน้อย ${MIN_PASSWORD} ตัวอักษร`),
  role: z.enum(["employee", "admin"]),
});

export async function createUser(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const values = Object.fromEntries(["name", "email", "password", "role"].map((k) => [k, String(formData.get(k) ?? "")]));
  const parsed = CreateUserSchema.safeParse(values);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "ข้อมูลไม่ครบ", values };
  const { name, email, password, role } = parsed.data;
  const db = await getDb();
  try {
    await db.insert(users).values({ name, email, role, passwordHash: await hashPassword(password) });
  } catch (err) {
    if (isUniqueViolation(err)) return { error: "อีเมลนี้มีในระบบแล้ว", values };
    throw err;
  }
  revalidatePath("/", "layout");
  return { success: `สร้างบัญชี ${name} แล้ว` };
}

export async function resetPassword(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const id = z.uuid().parse(formData.get("id"));
  const password = String(formData.get("password") ?? "");
  if (password.length < MIN_PASSWORD) return { error: `รหัสผ่านต้องมีอย่างน้อย ${MIN_PASSWORD} ตัวอักษร` };
  const db = await getDb();
  await db.update(users).set({ passwordHash: await hashPassword(password) }).where(eq(users.id, id));
  await db.delete(sessions).where(eq(sessions.userId, id));
  return { success: "ตั้งรหัสผ่านใหม่แล้ว ผู้ใช้ต้องเข้าสู่ระบบใหม่" };
}

export async function setUserActive(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = z.uuid().parse(formData.get("id"));
  const active = formData.get("active") === "true";
  if (id === admin.id) return; // HR can't lock themselves out.
  const db = await getDb();
  await db.update(users).set({ active }).where(eq(users.id, id));
  if (!active) await db.delete(sessions).where(eq(sessions.userId, id));
  revalidatePath("/", "layout");
}

const QuotaSchema = z.object({
  userId: z.uuid(),
  leaveTypeId: z.coerce.number().int().positive(),
  year: z.coerce.number().int().min(2000).max(2100),
  quota: z.string().trim(),
});

/** An empty quota removes the override, so the leave type's default applies again. */
export async function setLeaveQuota(_: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const parsed = QuotaSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "ข้อมูลไม่ถูกต้อง" };
  const { userId, leaveTypeId, year, quota } = parsed.data;
  const db = await getDb();
  const key = and(eq(leaveQuotas.userId, userId), eq(leaveQuotas.leaveTypeId, leaveTypeId), eq(leaveQuotas.year, year));

  if (quota === "") {
    await db.delete(leaveQuotas).where(key);
  } else {
    const value = Number(quota);
    if (!Number.isFinite(value) || value < 0 || value > 365 || (value * 2) % 1 !== 0) {
      return { error: "โควต้าต้องเป็นตัวเลข 0–365 (ทีละครึ่งวัน)" };
    }
    await db
      .insert(leaveQuotas)
      .values({ userId, leaveTypeId, year, quota: value })
      .onConflictDoUpdate({ target: [leaveQuotas.userId, leaveQuotas.leaveTypeId, leaveQuotas.year], set: { quota: value } });
  }
  revalidatePath("/", "layout");
  return { success: "บันทึกแล้ว" };
}
