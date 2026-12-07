import Link from "next/link";
import { and, asc, eq, gte, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { leaveRequests, leaveTypes } from "@/db/schema";
import { summarize } from "@/lib/attendance";
import { formatDays, HALF_DAY_LABEL } from "@/lib/leave-days";
import { getEventsInRange, groupBySession } from "@/lib/queries";
import { bangkokDate, formatDate, formatDateRange, formatDuration, formatMonth, formatTime, monthRange, shiftMonth } from "@/lib/time";
import { Timeline } from "./timeline";
import { Badge, Card } from "./ui";

export function parseMonth(value: string | string[] | undefined): string {
  const current = bangkokDate().slice(0, 7);
  return typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && value <= current ? value : current;
}

/** One person's sessions and approved leave for a month. `basePath` is where month links point. */
export async function MonthAttendance({ userId, month, basePath }: { userId: string; month: string; basePath: string }) {
  const { start, end } = monthRange(month);
  const db = await getDb();
  const [events, leaves] = await Promise.all([
    getEventsInRange(userId, start, end),
    db
      .select({
        id: leaveRequests.id,
        startDate: leaveRequests.startDate,
        endDate: leaveRequests.endDate,
        halfDay: leaveRequests.halfDay,
        days: leaveRequests.days,
        typeName: leaveTypes.name,
      })
      .from(leaveRequests)
      .innerJoin(leaveTypes, eq(leaveTypes.id, leaveRequests.leaveTypeId))
      .where(
        and(
          eq(leaveRequests.userId, userId),
          eq(leaveRequests.status, "approved"),
          lte(leaveRequests.startDate, end),
          gte(leaveRequests.endDate, start),
        ),
      )
      .orderBy(asc(leaveRequests.startDate)),
  ]);

  const now = new Date();
  const sessions = groupBySession(events).map((s) => ({ ...s, summary: summarize(s.events, now)! }));
  const totalWork = sessions.reduce((a, s) => a + s.summary.workMs, 0);
  const daysWorked = new Set(sessions.map((s) => s.workDate)).size;
  const current = bangkokDate().slice(0, 7);
  const sep = basePath.includes("?") ? "&" : "?";

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between rounded-2xl bg-white p-2 shadow-sm ring-1 ring-slate-200">
        <Link href={`${basePath}${sep}month=${shiftMonth(month, -1)}`} className="rounded-xl px-3 py-2 text-teal-700" aria-label="เดือนก่อน">‹</Link>
        <span className="font-medium">{formatMonth(month)}</span>
        {month < current ? (
          <Link href={`${basePath}${sep}month=${shiftMonth(month, 1)}`} className="rounded-xl px-3 py-2 text-teal-700" aria-label="เดือนถัดไป">›</Link>
        ) : (
          <span className="px-3 py-2 text-slate-300">›</span>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2 text-center">
        <Stat label="วันที่ทำงาน" value={`${daysWorked} วัน`} />
        <Stat label="ชั่วโมงรวม" value={`${(totalWork / 3_600_000).toFixed(1)} ชม.`} />
        <Stat label="วันลา" value={formatDays(leaves.reduce((a, l) => a + l.days, 0))} />
      </div>

      {leaves.length > 0 && (
        <Card>
          <h2 className="mb-2 font-semibold">วันลา (อนุมัติแล้ว)</h2>
          <ul className="space-y-1.5 text-sm">
            {leaves.map((l) => (
              <li key={l.id} className="flex justify-between gap-2">
                <span>{formatDateRange(l.startDate, l.endDate)}{l.halfDay ? ` (${HALF_DAY_LABEL[l.halfDay]})` : ""}</span>
                <span className="text-slate-500">{l.typeName}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {sessions.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">ไม่มีการลงเวลาในเดือนนี้</p>
      ) : (
        sessions.map((s) => (
          <details key={s.sessionId} className="group rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
            <summary className="flex cursor-pointer list-none items-center gap-3 p-4">
              <div className="flex-1">
                <p className="font-medium">{formatDate(s.workDate)}</p>
                <p className="text-sm text-slate-500">
                  {formatTime(s.summary.start)} – {s.summary.end ? formatTime(s.summary.end) : "ยังไม่เลิกงาน"}
                  {s.summary.breakCount > 0 && ` · พัก ${s.summary.breakCount} ครั้ง`}
                </p>
              </div>
              <div className="text-right">
                <p className="font-semibold tabular-nums">{formatDuration(s.summary.workMs)}</p>
                {s.summary.open && <Badge tone={s.workDate < bangkokDate() ? "red" : "green"}>{s.workDate < bangkokDate() ? "ลืมเลิกงาน" : "กำลังทำงาน"}</Badge>}
              </div>
              <span className="text-slate-400 transition group-open:rotate-90" aria-hidden>›</span>
            </summary>
            <div className="border-t border-slate-100 p-4">
              <Timeline events={s.events} />
            </div>
          </details>
        ))
      )}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
      <p className="text-xs text-slate-500">{label}</p>
      <p className="mt-0.5 font-semibold">{value}</p>
    </div>
  );
}
