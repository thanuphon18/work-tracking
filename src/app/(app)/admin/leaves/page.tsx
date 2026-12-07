import { asc, desc, eq, ne } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { getDb } from "@/db";
import { leaveRequests, leaveTypes, users } from "@/db/schema";
import { formatDays, HALF_DAY_LABEL } from "@/lib/leave-days";
import { getLeaveBalances } from "@/lib/queries";
import { formatDateRange, formatDateTime } from "@/lib/time";
import { Badge, Card, LEAVE_STATUS } from "@/components/ui";
import { ReviewForm } from "./review-form";

const reviewer = alias(users, "reviewer");

const columns = {
  id: leaveRequests.id,
  userId: leaveRequests.userId,
  leaveTypeId: leaveRequests.leaveTypeId,
  startDate: leaveRequests.startDate,
  endDate: leaveRequests.endDate,
  halfDay: leaveRequests.halfDay,
  days: leaveRequests.days,
  reason: leaveRequests.reason,
  status: leaveRequests.status,
  reviewNote: leaveRequests.reviewNote,
  reviewedAt: leaveRequests.reviewedAt,
  createdAt: leaveRequests.createdAt,
  userName: users.name,
  typeName: leaveTypes.name,
  reviewerName: reviewer.name,
};

export default async function AdminLeavesPage() {
  const db = await getDb();
  const base = () =>
    db
      .select(columns)
      .from(leaveRequests)
      .innerJoin(users, eq(users.id, leaveRequests.userId))
      .innerJoin(leaveTypes, eq(leaveTypes.id, leaveRequests.leaveTypeId))
      .leftJoin(reviewer, eq(reviewer.id, leaveRequests.reviewedBy));

  const [pending, recent] = await Promise.all([
    base().where(eq(leaveRequests.status, "pending")).orderBy(asc(leaveRequests.startDate)),
    base().where(ne(leaveRequests.status, "pending")).orderBy(desc(leaveRequests.reviewedAt)).limit(30),
  ]);

  // Balance of each requester for each request's year, to show next to the request.
  const balances = new Map<string, Awaited<ReturnType<typeof getLeaveBalances>>>();
  for (const year of new Set(pending.map((r) => Number(r.startDate.slice(0, 4))))) {
    const ids = [...new Set(pending.filter((r) => r.startDate.startsWith(String(year))).map((r) => r.userId))];
    balances.set(String(year), await getLeaveBalances(ids, year));
  }

  return (
    <>
      <h2 className="mb-2 text-sm font-medium text-slate-500">รออนุมัติ ({pending.length})</h2>
      {pending.length === 0 ? (
        <p className="mb-6 py-6 text-center text-sm text-slate-500">ไม่มีคำขอที่รออนุมัติ</p>
      ) : (
        <div className="mb-6 space-y-3">
          {pending.map((r) => {
            const bal = balances.get(r.startDate.slice(0, 4))?.get(r.userId)?.find((b) => b.leaveTypeId === r.leaveTypeId);
            return (
              <Card key={r.id}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{r.userName}</p>
                    <p className="text-sm">{r.typeName} · {formatDays(r.days)}</p>
                    <p className="text-sm text-slate-500">
                      {formatDateRange(r.startDate, r.endDate)}
                      {r.halfDay && ` (${HALF_DAY_LABEL[r.halfDay]})`}
                    </p>
                  </div>
                  {bal && (
                    <p className="text-right text-xs text-slate-500">
                      คงเหลือ
                      <span className="block text-base font-semibold text-slate-800">
                        {bal.remaining === null ? "ไม่จำกัด" : formatDays(bal.remaining)}
                      </span>
                    </p>
                  )}
                </div>
                <p className="mt-2 rounded-xl bg-slate-50 p-2 text-sm">{r.reason}</p>
                <p className="mt-1 text-xs text-slate-400">ส่งเมื่อ {formatDateTime(r.createdAt)}</p>
                <ReviewForm id={r.id} />
              </Card>
            );
          })}
        </div>
      )}

      <h2 className="mb-2 text-sm font-medium text-slate-500">ดำเนินการล่าสุด</h2>
      <div className="space-y-2">
        {recent.map((r) => (
          <Card key={r.id} className="!p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="text-sm">
                <p className="font-medium">{r.userName} · {r.typeName} {formatDays(r.days)}</p>
                <p className="text-slate-500">{formatDateRange(r.startDate, r.endDate)}{r.halfDay && ` (${HALF_DAY_LABEL[r.halfDay]})`}</p>
                {r.reviewerName && r.reviewedAt && (
                  <p className="text-xs text-slate-400">โดย {r.reviewerName} · {formatDateTime(r.reviewedAt)}</p>
                )}
              </div>
              <Badge tone={LEAVE_STATUS[r.status].tone}>{LEAVE_STATUS[r.status].label}</Badge>
            </div>
          </Card>
        ))}
      </div>
    </>
  );
}
