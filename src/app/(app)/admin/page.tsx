import Link from "next/link";
import { and, asc, count, desc, eq, gte, inArray, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { leaveRequests, leaveTypes, timeEvents } from "@/db/schema";
import { STATUS_LABEL, statusAfter, summarize, type Status } from "@/lib/attendance";
import { HALF_DAY_LABEL } from "@/lib/leave-days";
import { getActiveUsers, groupBySession } from "@/lib/queries";
import { bangkokDate, formatDate, formatDuration, formatTime } from "@/lib/time";
import { Badge, Card, MapLink } from "@/components/ui";

const tone: Record<Status, "green" | "amber" | "slate"> = { working: "green", on_break: "amber", off: "slate" };

export default async function AdminTodayPage() {
  const today = bangkokDate();
  const db = await getDb();
  const people = await getActiveUsers();
  const ids = people.map((p) => p.id);

  const [latest, todays, leaves, [{ pending }]] = await Promise.all([
    // Latest event per person = their current state.
    db
      .selectDistinctOn([timeEvents.userId])
      .from(timeEvents)
      .where(inArray(timeEvents.userId, ids))
      .orderBy(timeEvents.userId, desc(timeEvents.seq)),
    db.select().from(timeEvents).where(eq(timeEvents.workDate, today)).orderBy(asc(timeEvents.seq)),
    db
      .select({ userId: leaveRequests.userId, halfDay: leaveRequests.halfDay, typeName: leaveTypes.name })
      .from(leaveRequests)
      .innerJoin(leaveTypes, eq(leaveTypes.id, leaveRequests.leaveTypeId))
      .where(and(eq(leaveRequests.status, "approved"), lte(leaveRequests.startDate, today), gte(leaveRequests.endDate, today))),
    db.select({ pending: count() }).from(leaveRequests).where(eq(leaveRequests.status, "pending")),
  ]);

  const now = new Date();
  const rows = people.map((p) => {
    const last = latest.find((e) => e.userId === p.id);
    const status = statusAfter(last?.type);
    const sessions = groupBySession(todays.filter((e) => e.userId === p.id)).reverse();
    const summaries = sessions.map((s) => summarize(s.events, now)!);
    return {
      ...p,
      status,
      last,
      forgotCheckout: status !== "off" && last!.workDate < today,
      checkedOutToday: status === "off" && sessions.length > 0,
      firstIn: summaries[0]?.start,
      workMs: summaries.reduce((a, s) => a + s.workMs, 0),
      leave: leaves.find((l) => l.userId === p.id),
    };
  });

  const working = rows.filter((r) => r.status === "working").length;
  const onBreak = rows.filter((r) => r.status === "on_break").length;
  const onLeave = rows.filter((r) => r.leave).length;

  return (
    <>
      <p className="mb-3 text-sm text-slate-500">{formatDate(today)}</p>
      <div className="mb-4 grid grid-cols-3 gap-2 text-center">
        <Summary label="ทำงานอยู่" value={working} />
        <Summary label="พักอยู่" value={onBreak} />
        <Summary label="ลา" value={onLeave} />
      </div>

      {pending > 0 && (
        <Link href="/admin/leaves" className="mb-4 flex items-center justify-between rounded-2xl bg-amber-50 px-4 py-3 text-amber-900 ring-1 ring-amber-200">
          <span>มีคำขอลารออนุมัติ {pending} รายการ</span>
          <span aria-hidden>›</span>
        </Link>
      )}

      <div className="space-y-2">
        {rows.map((r) => (
          <Card key={r.id} className="!p-3">
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <Link href={`/admin/users/${r.id}`} className="font-medium">{r.name}</Link>
                <p className="text-sm text-slate-500">
                  {r.firstIn ? `เข้า ${formatTime(r.firstIn)} · ${formatDuration(r.workMs)}` : "ยังไม่ลงเวลาวันนี้"}
                </p>
                {r.leave && (
                  <p className="text-sm text-sky-700">{r.leave.typeName}{r.leave.halfDay ? ` (${HALF_DAY_LABEL[r.leave.halfDay]})` : ""}</p>
                )}
              </div>
              <div className="flex flex-col items-end gap-1">
                {r.forgotCheckout ? (
                  <Badge tone="red">ลืมเลิกงาน</Badge>
                ) : r.checkedOutToday ? (
                  <Badge tone="blue">เลิกงานแล้ว</Badge>
                ) : (
                  <Badge tone={tone[r.status]}>{STATUS_LABEL[r.status]}</Badge>
                )}
                {r.last && r.status !== "off" && <MapLink lat={r.last.lat} lng={r.last.lng} />}
              </div>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}

function Summary({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl bg-white p-3 shadow-sm ring-1 ring-slate-200">
      <p className="text-2xl font-semibold">{value}</p>
      <p className="text-xs text-slate-500">{label}</p>
    </div>
  );
}
