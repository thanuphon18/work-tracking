import type { LeaveBalance } from "@/lib/queries";
import { formatDays } from "@/lib/leave-days";

export function LeaveBalances({ balances }: { balances: LeaveBalance[] }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {balances.map((b) => (
        <div key={b.leaveTypeId} className="rounded-2xl bg-white p-3 text-center shadow-sm ring-1 ring-slate-200">
          <p className="text-xs text-slate-500">{b.name}</p>
          <p className="mt-1 text-2xl font-semibold tabular-nums">
            {b.remaining === null ? "∞" : Number.isInteger(b.remaining) ? b.remaining : b.remaining.toFixed(1)}
          </p>
          <p className="text-[11px] leading-tight text-slate-500">
            {b.quota === null ? "ไม่จำกัด" : `ใช้ ${b.used} จาก ${b.quota}`}
            {b.pending > 0 && <span className="block text-amber-700">รออนุมัติ {formatDays(b.pending)}</span>}
          </p>
        </div>
      ))}
    </div>
  );
}
