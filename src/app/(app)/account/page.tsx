import { logout } from "@/app/actions/auth";
import { requireUser } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { Card, PageTitle } from "@/components/ui";
import { ChangePasswordForm } from "./change-password-form";

export default async function AccountPage() {
  const user = await requireUser();
  return (
    <>
      <PageTitle>บัญชี</PageTitle>
      <Card className="mb-4">
        <p className="font-medium">{user.name}</p>
        <p className="text-sm text-slate-500">{user.email}</p>
        <p className="mt-1 text-xs text-slate-500">{user.role === "admin" ? "HR / ผู้ดูแลระบบ" : "พนักงาน"}</p>
      </Card>
      <Card className="mb-4">
        <h2 className="mb-3 font-semibold">เปลี่ยนรหัสผ่าน</h2>
        <ChangePasswordForm />
      </Card>
      <form action={logout}>
        <SubmitButton variant="secondary" className="w-full">ออกจากระบบ</SubmitButton>
      </form>
    </>
  );
}
