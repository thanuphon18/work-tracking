"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { and, eq } from "drizzle-orm";
import * as z from "zod";
import { getDb } from "@/db";
import { leaveRequests, leaveTypes } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { countLeaveDays, formatDays } from "@/lib/leave-days";
import { getLeaveBalances, hasOverlappingLeave } from "@/lib/queries";
import type { FormState } from "./auth";

const day = z.iso.date();

const RequestSchema = z.object({
  leaveTypeId: z.coerce.number().int().positive(),
  startDate: day,
  endDate: day,
  halfDay: z.enum(["full", "am", "pm"]),
  reason: z.string().trim().min(1, "กรุณาระบุเหตุผล").max(500),
});

export async function requestLeave(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const fail = (error: string): FormState => ({ error, values: { reason: String(formData.get("reason") ?? "") } });
  const parsed = RequestSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return fail(parsed.error.issues[0]?.message ?? "ข้อมูลไม่ครบ");
  const { leaveTypeId, startDate, reason } = parsed.data;
  const halfDay = parsed.data.halfDay === "full" ? null : parsed.data.halfDay;
  const endDate = halfDay ? startDate : parsed.data.endDate;

  if (endDate < startDate) return fail("วันสิ้นสุดต้องไม่ก่อนวันเริ่ม");
  if (startDate.slice(0, 4) !== endDate.slice(0, 4)) return fail("ช่วงลาต้องอยู่ในปีเดียวกัน กรุณาแยกเป็น 2 รายการ");

  const db = await getDb();
  const [type] = await db
    .select()
    .from(leaveTypes)
    .where(and(eq(leaveTypes.id, leaveTypeId), eq(leaveTypes.active, true)))
    .limit(1);
  if (!type) return fail("ไม่พบประเภทการลา");

  const days = countLeaveDays(startDate, endDate, halfDay);
  if (days === 0) return fail("ช่วงที่เลือกเป็นวันเสาร์-อาทิตย์ทั้งหมด");
  if (await hasOverlappingLeave(user.id, startDate, endDate)) return fail("มีคำขอลาในช่วงวันนี้อยู่แล้ว");

  const balance = (await getLeaveBalances([user.id], Number(startDate.slice(0, 4))))
    .get(user.id)
    ?.find((b) => b.leaveTypeId === leaveTypeId);
  if (balance?.remaining != null) {
    const available = balance.remaining - balance.pending;
    if (days > available) {
      return fail(`${type.name}คงเหลือ ${formatDays(Math.max(0, available))} (รวมที่รออนุมัติแล้ว) แต่ขอ ${formatDays(days)}`);
    }
  }

  await db.insert(leaveRequests).values({ userId: user.id, leaveTypeId, startDate, endDate, halfDay, days, reason });
  revalidatePath("/", "layout");
  redirect("/leave");
}

/** The requester can cancel their own request while it is still pending. */
export async function cancelLeave(formData: FormData): Promise<void> {
  const user = await requireUser();
  const id = z.uuid().parse(formData.get("id"));
  const db = await getDb();
  await db
    .update(leaveRequests)
    .set({ status: "cancelled" })
    .where(and(eq(leaveRequests.id, id), eq(leaveRequests.userId, user.id), eq(leaveRequests.status, "pending")));
  revalidatePath("/", "layout");
}
