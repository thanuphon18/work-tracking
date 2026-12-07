"use client";

import { useActionState } from "react";
import { changePassword } from "@/app/actions/auth";
import { SubmitButton } from "@/components/submit-button";
import { inputClass, labelClass, Message } from "@/components/ui";

export function ChangePasswordForm() {
  const [state, action] = useActionState(changePassword, undefined);
  return (
    <form action={action} className="space-y-3">
      <div>
        <label htmlFor="current" className={labelClass}>รหัสผ่านปัจจุบัน</label>
        <input id="current" name="current" type="password" autoComplete="current-password" required className={inputClass} />
      </div>
      <div>
        <label htmlFor="next" className={labelClass}>รหัสผ่านใหม่</label>
        <input id="next" name="next" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
      </div>
      <div>
        <label htmlFor="confirm" className={labelClass}>ยืนยันรหัสผ่านใหม่</label>
        <input id="confirm" name="confirm" type="password" autoComplete="new-password" minLength={8} required className={inputClass} />
      </div>
      <Message state={state} />
      <SubmitButton className="w-full">บันทึก</SubmitButton>
    </form>
  );
}
