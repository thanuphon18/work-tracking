import { requireUser } from "@/lib/auth";
import { BottomNav } from "@/components/bottom-nav";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  return (
    <div className="mx-auto min-h-dvh max-w-md pb-[calc(5rem+env(safe-area-inset-bottom))]">
      <main className="px-4 pt-[calc(1.25rem+env(safe-area-inset-top))]">{children}</main>
      <BottomNav isAdmin={user.role === "admin"} />
    </div>
  );
}
