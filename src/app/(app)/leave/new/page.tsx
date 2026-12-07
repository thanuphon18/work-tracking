import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { getLeaveBalances } from "@/lib/queries";
import { bangkokDate, bangkokYear } from "@/lib/time";
import { PageTitle } from "@/components/ui";
import { LeaveForm } from "./leave-form";

export default async function NewLeavePage() {
  const user = await requireUser();
  const year = bangkokYear();
  const balances = (await getLeaveBalances([user.id], year)).get(user.id) ?? [];
  return (
    <>
      <PageTitle action={<Link href="/leave" className="text-sm text-teal-700">ยกเลิก</Link>}>ขอลา</PageTitle>
      <LeaveForm
        today={bangkokDate()}
        year={year}
        types={balances.map((b) => ({
          id: b.leaveTypeId,
          name: b.name,
          available: b.remaining === null ? null : b.remaining - b.pending,
        }))}
      />
    </>
  );
}
