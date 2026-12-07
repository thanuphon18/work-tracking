import { statusAfter } from "@/lib/attendance";
import { requireUser } from "@/lib/auth";
import { HALF_DAY_LABEL } from "@/lib/leave-days";
import { getApprovedLeaveOn, getEventsInRange, getLastEvent, getSessionEvents, groupBySession } from "@/lib/queries";
import { bangkokDate, formatDate } from "@/lib/time";
import { ClockPanel } from "@/components/clock-panel";
import { Timeline } from "@/components/timeline";
import { Card } from "@/components/ui";

export default async function HomePage() {
  const user = await requireUser();
  const today = bangkokDate();
  const [last, todayEvents, leave] = await Promise.all([
    getLastEvent(user.id),
    getEventsInRange(user.id, today, today),
    getApprovedLeaveOn(user.id, today),
  ]);
  const status = statusAfter(last?.type);

  // A session left open from an earlier day (forgot to check out) is still the current one.
  const staleOpen = status !== "off" && last && last.workDate < today ? last : null;
  const events = staleOpen ? [...(await getSessionEvents(user.id, staleOpen.sessionId)), ...todayEvents] : todayEvents;
  const sessions = groupBySession(events).reverse();

  return (
    <>
      <header className="mb-4">
        <p className="text-sm text-slate-500">{formatDate(today)}</p>
        <h1 className="text-xl font-semibold">สวัสดี {user.name}</h1>
      </header>

      {staleOpen && (
        <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-800 ring-1 ring-amber-200">
          คุณยังไม่ได้กดเลิกงานของวันที่ {formatDate(staleOpen.workDate)} — กดเลิกงานแล้วแจ้ง HR เพื่อแก้เวลาให้ถูกต้อง
        </p>
      )}
      {leave && (
        <p className="mb-3 rounded-xl bg-sky-50 px-3 py-2 text-sm text-sky-800 ring-1 ring-sky-200">
          วันนี้คุณมี{leave.typeName}ที่อนุมัติแล้ว{leave.halfDay ? ` (${HALF_DAY_LABEL[leave.halfDay]})` : " (เต็มวัน)"}
        </p>
      )}

      <ClockPanel
        status={status}
        expectedSeq={last?.seq ?? 0}
        sessions={sessions.map((s) => s.events.map((e) => ({ type: e.type, at: e.at.toISOString() })))}
      />

      {sessions.length > 0 && (
        <Card className="mt-4">
          <h2 className="mb-3 font-semibold">รายการวันนี้</h2>
          <Timeline events={sessions.flatMap((s) => s.events)} />
        </Card>
      )}
    </>
  );
}
