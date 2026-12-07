"use client";

import { useActionState } from "react";
import { login } from "@/app/actions/auth";
import { SubmitButton } from "@/components/submit-button";
import { inputClass, labelClass, Message } from "@/components/ui";

export function LoginForm() {
  const [state, action] = useActionState(login, undefined);
  return (
    <form action={action} className="space-y-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200">
      <div>
        <label htmlFor="email" className={labelClass}>อีเมล</label>
        <input id="email" name="email" type="email" autoComplete="username" inputMode="email" required defaultValue={state?.values?.email} className={inputClass} />
      </div>
      <div>
        <label htmlFor="password" className={labelClass}>รหัสผ่าน</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={inputClass} />
      </div>
      <Message state={state} />
      <SubmitButton className="w-full">เข้าสู่ระบบ</SubmitButton>
    </form>
  );
}
