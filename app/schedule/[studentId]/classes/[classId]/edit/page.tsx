import { redirect } from "next/navigation";

import { dashboardClassFormSearch, getClassEditHref } from "@/app/students/classes/navigation";

export default async function DashboardClassEditPage({
  params,
}: PageProps<"/schedule/[studentId]/classes/[classId]/edit">) {
  const { studentId, classId } = await params;
  redirect(getClassEditHref(studentId, classId, false) + dashboardClassFormSearch);
}
