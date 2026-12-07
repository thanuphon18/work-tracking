import Link from "next/link";
import { notFound } from "next/navigation";
import { and, desc, eq, gte, lte } from "drizzle-orm";
import * as z from "zod";
import { adminCancelLeave, setUserActive } from "@/app/actions/admin";
import { getDb } from "@/db";
import { leaveQuotas, leaveRequests, leaveTypes, users } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { formatDays, HALF_DAY_LABEL } from "@/lib/leave-days";
import { getLeaveBalances } from "@/lib/queries";
import { bangkokYear, formatDateRange } from "@/lib/time";
import { LeaveBalances } from "@/components/leave-balances";
import { MonthAttendance, parseMonth } from "@/components/month-attendance";
import { SubmitButton } from "@/components/submit-button";
import { Badge, Card, LEAVE_STATUS } from "@/components/ui";
import { QuotaForm, ResetPasswordForm } from "./forms";

export default async function AdminUserPage({ params, searchParams }: PageProps<"/admin/users/[id]">) {
  const me = await requireAdmin();
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const sp = await searchParams;
  const month = parseMonth(sp.month);
  const year = bangkokYear();

  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.id, id)).limit(1);
  if (!user) notFound();

  const [balances, overrides, requests] = await Promise.all([
    getLeaveBalances([id], year),
    db.select().from(leaveQuotas).where(and(eq(leaveQuotas.userId, id), eq(leaveQuotas.year, year))),
    db
      .select({
        id: leaveRequests.id,
        startDate: leaveRequests.startDate,
        endDate: leaveRequests.endDate,
        halfDay: leaveRequests.halfDay,
        days: leaveRequests.days,
        reason: leaveRequests.reason,
        status: leaveRequests.status,
        typeName: leaveTypes.name,
      })
      .from(leaveRequests)
      .innerJoin(leaveTypes, eq(leaveTypes.id, leaveRequests.leaveTypeId))
      .where(and(eq(leaveRequests.userId, id), gte(leaveRequests.startDate, `${year}-01-01`), lte(leaveRequests.startDate, `${year}-12-31`)))
      .orderBy(desc(leaveRequests.startDate)),
  ]);
  const types = await db.select().from(leaveTypes).where(eq(leaveTypes.active, true));
  const userBalances = balances.get(id) ?? [];

  return (
    <>
      <Link href="/admin/users" className="mb-3 inline-block text-sm text-teal-700">‹ พนักงานทั้งหมด</Link>
      <Card className="mb-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h1 className="text-lg font-semibold">{user.name}</h1>
            <p className="truncate text-sm text-slate-500">{user.email}</p>
          </div>
          <div className="flex gap-1">
            {user.role === "admin" && <Badge tone="blue">HR</Badge>}
            {!user.active && <Badge tone="slate">ปิดใช้งาน</Badge>}
          </div>
        </div>
      </Card>

      <h2 className="mb-2 text-sm font-medium text-slate-500">วันลาคงเหลือปี {year + 543}</h2>
      <LeaveBalances balances={userBalances} />

      <details className="mt-3 rounded-2xl bg-white shadow-sm ring-1 ring-slate-200">
        <summary className="cursor-pointer p-4 font-medium">ตั้งโควต้าวันลาปี {year + 543}</summary>
        <div className="space-y-3 border-t border-slate-100 p-4">
          {types.map((t) => {
            const override = overrides.find((o) => o.leaveTypeId === t.id);
            return (
              <QuotaForm
                key={t.id}
                userId={id}
                year={year}
                leaveTypeId={t.id}
                name={t.name}
                value={override ? String(override.quota) : ""}
                defaultQuota={t.defaultQuota}
              />
            );
          })}
          <p className="text-xs text-slate-500">เว้นว่างเพื่อใช้ค่าเริ่มต้นของบริษัท</p>
        </div>
      </details>

      <h2 className="mb-2 mt-6 text-sm font-medium text-slate-500">คำขอลาปี {year + 543}</h2>
      {requests.length === 0 ? (
        <p className="py-4 text-center text-sm text-slate-500">ไม่มีคำขอลา</p>
      ) : (
        <div className="space-y-2">
          {requests.map((r) => (
            <Card key={r.id} className="!p-3">
              <div className="flex items-start justify-between gap-2">
                <div className="text-sm">
                  <p className="font-medium">{r.typeName} · {formatDays(r.days)}</p>
                  <p className="text-slate-500">{formatDateRange(r.startDate, r.endDate)}{r.halfDay && ` (${HALF_DAY_LABEL[r.halfDay]})`}</p>
                  <p className="mt-1 text-slate-600">{r.reason}</p>
                </div>
                <Badge tone={LEAVE_STATUS[r.status].tone}>{LEAVE_STATUS[r.status].label}</Badge>
              </div>
              {(r.status === "approved" || r.status === "pending") && (
                <form action={adminCancelLeave} className="mt-2 text-right">
                  <input type="hidden" name="id" value={r.id} />
                  <SubmitButton variant="secondary" className="!px-3 !py-1.5 text-sm">ยกเลิกการลานี้</SubmitButton>
                </form>
              )}
            </Card>
          ))}
        </div>
      )}

      <h2 className="mb-2 mt-6 text-sm font-medium text-slate-500">การลงเวลา</h2>
      <MonthAttendance userId={id} month={month} basePath={`/admin/users/${id}`} />

      <h2 className="mb-2 mt-6 text-sm font-medium text-slate-500">บัญชี</h2>
      <Card className="space-y-4">
        <ResetPasswordForm id={id} />
        {user.id !== me.id && (
          <form action={setUserActive}>
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="active" value={String(!user.active)} />
            <SubmitButton variant={user.active ? "danger" : "primary"} className="w-full">
              {user.active ? "ปิดการใช้งานบัญชี" : "เปิดการใช้งานบัญชี"}
            </SubmitButton>
          </form>
        )}
      </Card>
    </>
  );
}
