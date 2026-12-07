"use client";

import { useActionState, useState } from "react";
import { requestLeave } from "@/app/actions/leave";
import { SubmitButton } from "@/components/submit-button";
import { inputClass, labelClass, Message } from "@/components/ui";
import { countLeaveDays, formatDays } from "@/lib/leave-days";

type Props = {
  today: string;
  year: number;
  /** available = remaining minus pending; null = no limit. Valid for the current year only. */
  types: { id: number; name: string; available: number | null }[];
};

export function LeaveForm({ today, year, types }: Props) {
  const [state, action] = useActionState(requestLeave, undefined);
  const [typeId, setTypeId] = useState(String(types[0]?.id ?? ""));
  const [mode, setMode] = useState<"full" | "am" | "pm">("full");
  const [start, setStart] = useState(today);
  const [end, setEnd] = useState(today);

  const halfDay = mode === "full" ? null : mode;
  const effectiveEnd = halfDay ? start : end;
  const days = start && effectiveEnd ? countLeaveDays(start, effectiveEnd, halfDay) : 0;
  const type = types.find((t) => String(t.id) === typeId);
  const overQuota =
    type?.available != null && start.startsWith(String(year)) && days > type.available;

  return (
    <form action={action} className="space-y-4">
      <div>
        <label htmlFor="leaveTypeId" className={labelClass}>ประเภทการลา</label>
        <select id="leaveTypeId" name="leaveTypeId" value={typeId} onChange={(e) => setTypeId(e.target.value)} className={inputClass}>
          {types.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name} {t.available === null ? "" : `(เหลือ ${formatDays(Math.max(0, t.available))})`}
            </option>
          ))}
        </select>
      </div>

      <fieldset>
        <legend className={labelClass}>ช่วงเวลา</legend>
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ["full", "เต็มวัน"],
              ["am", "ครึ่งเช้า"],
              ["pm", "ครึ่งบ่าย"],
            ] as const
          ).map(([value, label]) => (
            <label
              key={value}
              className={`cursor-pointer rounded-xl py-3 text-center text-sm font-medium ring-1 ${
                mode === value ? "bg-teal-700 text-white ring-teal-700" : "bg-white text-slate-700 ring-slate-300"
              }`}
            >
              <input type="radio" name="halfDay" value={value} checked={mode === value} onChange={() => setMode(value)} className="sr-only" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div className={halfDay ? "" : "grid grid-cols-2 gap-3"}>
        <div>
          <label htmlFor="startDate" className={labelClass}>{halfDay ? "วันที่" : "ตั้งแต่"}</label>
          <input
            id="startDate"
            name="startDate"
            type="date"
            required
            value={start}
            onChange={(e) => {
              setStart(e.target.value);
              if (end < e.target.value) setEnd(e.target.value);
            }}
            className={inputClass}
          />
        </div>
        {halfDay ? (
          <input type="hidden" name="endDate" value={start} />
        ) : (
          <div>
            <label htmlFor="endDate" className={labelClass}>ถึง</label>
            <input id="endDate" name="endDate" type="date" required min={start} value={end} onChange={(e) => setEnd(e.target.value)} className={inputClass} />
          </div>
        )}
      </div>

      <p className={`rounded-xl px-3 py-2 text-sm ${overQuota ? "bg-red-50 text-red-700" : "bg-slate-50 text-slate-600"}`}>
        ใช้วันลา <strong>{formatDays(days)}</strong> (ไม่นับเสาร์-อาทิตย์)
        {overQuota && " — เกินวันลาคงเหลือ"}
      </p>

      <div>
        <label htmlFor="reason" className={labelClass}>เหตุผล</label>
        <textarea id="reason" name="reason" rows={3} required maxLength={500} defaultValue={state?.values?.reason} className={inputClass} />
      </div>

      <Message state={state} />
      <SubmitButton className="w-full">ส่งคำขอลา</SubmitButton>
    </form>
  );
}
