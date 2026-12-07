"use client";

import { useActionState } from "react";
import { reviewLeave } from "@/app/actions/admin";
import { SubmitButton } from "@/components/submit-button";
import { inputClass, Message } from "@/components/ui";

export function ReviewForm({ id }: { id: string }) {
  const [state, action] = useActionState(reviewLeave, undefined);
  return (
    <form action={action} className="mt-3 space-y-2">
      <input type="hidden" name="id" value={id} />
      <input name="note" placeholder="หมายเหตุ (ถ้ามี)" maxLength={500} className={`${inputClass} !py-2 text-sm`} />
      <Message state={state} />
      <div className="grid grid-cols-2 gap-2">
        <SubmitButton variant="secondary" name="decision" value="rejected" className="!py-2.5">ไม่อนุมัติ</SubmitButton>
        <SubmitButton name="decision" value="approved" className="!py-2.5">อนุมัติ</SubmitButton>
      </div>
    </form>
  );
}
