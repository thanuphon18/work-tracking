import { and, desc, eq, gte } from "drizzle-orm";
import { cancelLeave } from "@/app/actions/leave";
import { getDb } from "@/db";
import { leaveRequests, leaveTypes } from "@/db/schema";
import { requireUser } from "@/lib/auth";
import { formatDays, HALF_DAY_LABEL } from "@/lib/leave-days";
import { getLeaveBalances } from "@/lib/queries";
import { bangkokYear, formatDateRange } from "@/lib/time";
import { LeaveBalances } from "@/components/leave-balances";
import { SubmitButton } from "@/components/submit-button";
import { Badge, ButtonLink, Card, LEAVE_STATUS, PageTitle } from "@/components/ui";

export default async function LeavePage() {
  const user = await requireUser();
  const year = bangkokYear();
  const db = await getDb();
  const [balances, requests] = await Promise.all([
    getLeaveBalances([user.id], year),
    db
      .select({
        id: leaveRequests.id,
        startDate: leaveRequests.startDate,
        endDate: leaveRequests.endDate,
        halfDay: leaveRequests.halfDay,
        days: leaveRequests.days,
        reason: leaveRequests.reason,
        status: leaveRequests.status,
        reviewNote: leaveRequests.reviewNote,
        typeName: leaveTypes.name,
      })
      .from(leaveRequests)
      .innerJoin(leaveTypes, eq(leaveTypes.id, leaveRequests.leaveTypeId))
      .where(and(eq(leaveRequests.userId, user.id), gte(leaveRequests.endDate, `${year - 1}-01-01`)))
      .orderBy(desc(leaveRequests.startDate)),
  ]);

  return (
    <>
      <PageTitle action={<ButtonLink href="/leave/new">+ ขอลา</ButtonLink>}>ลางาน</PageTitle>
      <h2 className="mb-2 text-sm font-medium text-slate-500">วันลาคงเหลือปี {year + 543}</h2>
      <LeaveBalances balances={balances.get(user.id) ?? []} />

      <h2 className="mb-2 mt-6 text-sm font-medium text-slate-500">คำขอลาของฉัน</h2>
      {requests.length === 0 ? (
        <p className="py-8 text-center text-sm text-slate-500">ยังไม่มีคำขอลา</p>
      ) : (
        <div className="space-y-3">
          {requests.map((r) => (
            <Card key={r.id}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-medium">{r.typeName} · {formatDays(r.days)}</p>
                  <p className="text-sm text-slate-500">
                    {formatDateRange(r.startDate, r.endDate)}
                    {r.halfDay && ` (${HALF_DAY_LABEL[r.halfDay]})`}
                  </p>
                </div>
                <Badge tone={LEAVE_STATUS[r.status].tone}>{LEAVE_STATUS[r.status].label}</Badge>
              </div>
              <p className="mt-2 text-sm text-slate-700">{r.reason}</p>
              {r.reviewNote && <p className="mt-1 text-sm text-slate-500">หมายเหตุจาก HR: {r.reviewNote}</p>}
              {r.status === "pending" && (
                <form action={cancelLeave} className="mt-3">
                  <input type="hidden" name="id" value={r.id} />
                  <SubmitButton variant="secondary" className="w-full !py-2 text-sm">ยกเลิกคำขอ</SubmitButton>
                </form>
              )}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
