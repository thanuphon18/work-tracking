"use client";

import { useFormStatus } from "react-dom";
import type { ReactNode } from "react";

const variants = {
  primary: "bg-teal-700 text-white active:bg-teal-800",
  danger: "bg-red-600 text-white active:bg-red-700",
  secondary: "bg-white text-slate-700 ring-1 ring-slate-300 active:bg-slate-50",
};

export function SubmitButton({
  children,
  variant = "primary",
  className = "",
  name,
  value,
}: {
  children: ReactNode;
  variant?: keyof typeof variants;
  className?: string;
  name?: string;
  value?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      name={name}
      value={value}
      disabled={pending}
      className={`rounded-xl px-4 py-3 text-base font-semibold disabled:opacity-60 ${variants[variant]} ${className}`}
    >
      {pending ? "กำลังบันทึก…" : children}
    </button>
  );
}
