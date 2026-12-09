import { redirect } from "next/navigation";

import { dashboardClassFormSearch, getClassAddHref } from "@/app/students/classes/navigation";

export default async function DashboardClassAddPage({
  params,
}: PageProps<"/schedule/[studentId]/classes/add">) {
  const { studentId } = await params;
  redirect(getClassAddHref(studentId, false) + dashboardClassFormSearch);
}
