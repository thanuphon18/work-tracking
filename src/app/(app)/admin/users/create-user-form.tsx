"use client";

import { useActionState } from "react";
import { createUser } from "@/app/actions/admin";
import { SubmitButton } from "@/components/submit-button";
import { inputClass, labelClass, Message } from "@/components/ui";

export function CreateUserForm() {
  const [state, action] = useActionState(createUser, undefined);
  const v = state?.values;
  return (
    <form action={action} className="space-y-3">
      <div>
        <label htmlFor="name" className={labelClass}>ชื่อ</label>
        <input id="name" name="name" required maxLength={100} defaultValue={v?.name} className={inputClass} />
      </div>
      <div>
        <label htmlFor="email" className={labelClass}>อีเมล (ใช้เข้าสู่ระบบ)</label>
        <input id="email" name="email" type="email" required autoComplete="off" defaultValue={v?.email} className={inputClass} />
      </div>
      <div>
        <label htmlFor="password" className={labelClass}>รหัสผ่านเริ่มต้น</label>
        <input id="password" name="password" type="text" required minLength={8} autoComplete="new-password" defaultValue={v?.password} className={inputClass} />
        <p className="mt-1 text-xs text-slate-500">แจ้งพนักงานให้เปลี่ยนรหัสผ่านหลังเข้าสู่ระบบครั้งแรก</p>
      </div>
      <div>
        <label htmlFor="role" className={labelClass}>สิทธิ์</label>
        <select id="role" name="role" defaultValue={v?.role || "employee"} className={inputClass}>
          <option value="employee">พนักงาน</option>
          <option value="admin">HR / ผู้ดูแลระบบ</option>
        </select>
      </div>
      <Message state={state} />
      <SubmitButton className="w-full">สร้างบัญชี</SubmitButton>
    </form>
  );
}
