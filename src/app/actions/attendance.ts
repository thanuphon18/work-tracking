"use server";

import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import * as z from "zod";
import { getDb, isUniqueViolation } from "@/db";
import { timeEvents } from "@/db/schema";
import { ALLOWED, statusAfter } from "@/lib/attendance";
import { requireUser } from "@/lib/auth";
import { getLastEvent } from "@/lib/queries";
import { bangkokDate } from "@/lib/time";

const Input = z.object({
  type: z.enum(["check_in", "break_start", "break_end", "check_out"]),
  /** The seq of the latest event the screen was showing; guards against stale screens. */
  expectedSeq: z.number().int().min(0),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  accuracy: z.number().min(0).nullable(),
});

export type RecordResult = { ok: true } | { ok: false; error: string };

export async function recordTimeEvent(input: z.input<typeof Input>): Promise<RecordResult> {
  const user = await requireUser();
  const parsed = Input.safeParse(input);
  if (!parsed.success) return { ok: false, error: "ข้อมูลไม่ถูกต้อง หรือไม่มีตำแหน่ง GPS" };
  const { type, expectedSeq, lat, lng, accuracy } = parsed.data;

  const last = await getLastEvent(user.id);
  const lastSeq = last?.seq ?? 0;
  if (lastSeq !== expectedSeq) {
    revalidatePath("/", "layout");
    return { ok: false, error: "สถานะมีการเปลี่ยนแปลง หน้าจอถูกอัปเดตแล้ว กรุณาตรวจสอบอีกครั้ง" };
  }
  if (!ALLOWED[statusAfter(last?.type)].includes(type)) {
    return { ok: false, error: "ทำรายการนี้ไม่ได้ในสถานะปัจจุบัน" };
  }

  const startsSession = type === "check_in";
  const db = await getDb();
  try {
    await db.insert(timeEvents).values({
      userId: user.id,
      seq: lastSeq + 1,
      sessionId: startsSession ? randomUUID() : last!.sessionId,
      workDate: startsSession ? bangkokDate() : last!.workDate,
      type,
      lat,
      lng,
      accuracy,
      userAgent: (await headers()).get("user-agent")?.slice(0, 300) ?? null,
    });
  } catch (err) {
    if (isUniqueViolation(err)) {
      revalidatePath("/", "layout");
      return { ok: false, error: "รายการนี้ถูกบันทึกไปแล้ว" };
    }
    throw err;
  }

  revalidatePath("/", "layout");
  return { ok: true };
}
