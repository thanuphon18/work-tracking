"use client";

import { useActionState } from "react";
import { resetPassword, setLeaveQuota } from "@/app/actions/admin";
import { SubmitButton } from "@/components/submit-button";
import { inputClass, labelClass, Message } from "@/components/ui";

export function QuotaForm(props: {
  userId: string;
  year: number;
  leaveTypeId: number;
  name: string;
  value: string;
  defaultQuota: number | null;
}) {
  const [state, action] = useActionState(setLeaveQuota, undefined);
  return (
    <form action={action}>
      <input type="hidden" name="userId" value={props.userId} />
      <input type="hidden" name="year" value={props.year} />
      <input type="hidden" name="leaveTypeId" value={props.leaveTypeId} />
      <label htmlFor={`quota-${props.leaveTypeId}`} className={labelClass}>{props.name} (วัน)</label>
      <div className="flex gap-2">
        <input
          id={`quota-${props.leaveTypeId}`}
          name="quota"
          inputMode="decimal"
          defaultValue={props.value}
          placeholder={props.defaultQuota === null ? "ไม่จำกัด" : `ค่าเริ่มต้น ${props.defaultQuota}`}
          className={`${inputClass} !py-2`}
        />
        <SubmitButton className="shrink-0 !py-2 text-sm">บันทึก</SubmitButton>
      </div>
      <div className="mt-1"><Message state={state} /></div>
    </form>
  );
}

export function ResetPasswordForm({ id }: { id: string }) {
  const [state, action] = useActionState(resetPassword, undefined);
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="id" value={id} />
      <label htmlFor="new-password" className={labelClass}>ตั้งรหัสผ่านใหม่</label>
      <div className="flex gap-2">
        <input id="new-password" name="password" type="text" minLength={8} required autoComplete="new-password" className={`${inputClass} !py-2`} />
        <SubmitButton variant="secondary" className="shrink-0 !py-2 text-sm">ตั้งรหัส</SubmitButton>
      </div>
      <Message state={state} />
    </form>
  );
}
