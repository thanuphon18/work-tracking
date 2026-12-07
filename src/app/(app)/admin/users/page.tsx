import Link from "next/link";
import { asc, desc } from "drizzle-orm";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { formatDays } from "@/lib/leave-days";
import { getLeaveBalances } from "@/lib/queries";
import { bangkokYear } from "@/lib/time";
import { Badge, Card } from "@/components/ui";
import { CreateUserForm } from "./create-user-form";

export default async function AdminUsersPage() {
  const db = await getDb();
  const year = bangkokYear();
  const all = await db
    .select({ id: users.id, name: users.name, email: users.email, role: users.role, active: users.active })
    .from(users)
    .orderBy(desc(users.active), asc(users.name));
  const balances = await getLeaveBalances(all.map((u) => u.id), year);

  return (
    <>
      <div className="mb-6 space-y-2">
        {all.map((u) => (
          <Link key={u.id} href={`/admin/users/${u.id}`} className="block">
            <Card className={`!p-3 ${u.active ? "" : "opacity-60"}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-medium">{u.name}</p>
                  <p className="truncate text-sm text-slate-500">{u.email}</p>
                </div>
                <div className="flex gap-1">
                  {u.role === "admin" && <Badge tone="blue">HR</Badge>}
                  {!u.active && <Badge tone="slate">ปิดใช้งาน</Badge>}
                </div>
              </div>
              <p className="mt-2 flex flex-wrap gap-x-3 text-xs text-slate-500">
                {balances.get(u.id)?.map((b) => (
                  <span key={b.leaveTypeId}>
                    {b.name} เหลือ {b.remaining === null ? "∞" : formatDays(b.remaining)}
                  </span>
                ))}
              </p>
            </Card>
          </Link>
        ))}
      </div>

      <Card>
        <h2 className="mb-3 font-semibold">เพิ่มพนักงาน</h2>
        <CreateUserForm />
      </Card>
    </>
  );
}
