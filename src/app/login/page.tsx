import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./login-form";

export default async function LoginPage() {
  if (await getCurrentUser()) redirect("/");
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-10">
      <div className="mb-8 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icon.svg" alt="" className="mx-auto mb-4 size-16" />
        <h1 className="text-2xl font-semibold">ลงเวลาทำงาน</h1>
        <p className="mt-1 text-sm text-slate-500">เข้าสู่ระบบด้วยบัญชีที่ได้รับจาก HR</p>
      </div>
      <LoginForm />
    </main>
  );
}
