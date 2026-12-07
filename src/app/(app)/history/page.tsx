import { requireUser } from "@/lib/auth";
import { MonthAttendance, parseMonth } from "@/components/month-attendance";
import { PageTitle } from "@/components/ui";

export default async function HistoryPage({ searchParams }: PageProps<"/history">) {
  const user = await requireUser();
  const month = parseMonth((await searchParams).month);
  return (
    <>
      <PageTitle>ประวัติการลงเวลา</PageTitle>
      <MonthAttendance userId={user.id} month={month} basePath="/history" />
    </>
  );
}
