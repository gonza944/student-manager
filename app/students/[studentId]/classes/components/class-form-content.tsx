import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";

import { getStudentClassDetailAction } from "@/app/students/classes/query-actions";
import { getDateOnlyToday } from "@/lib/students/contracts";

import { loadStudentProfile } from "../../load-profile";
import { ClassForm } from "./class-form";

export async function ClassFormContent({
  studentId,
  classId,
  mode,
  presentation = "modal",
}: {
  studentId: string;
  classId?: string;
  mode: "add" | "edit";
  presentation?: "modal" | "page";
}) {
  const [profile, t, result] = await Promise.all([
    loadStudentProfile(studentId),
    getTranslations("Classes"),
    classId ? getStudentClassDetailAction({ studentId, classId }) : null,
  ]);
  if (result && !result.ok) {
    if (result.error === "notFound") notFound();
    throw new Error(result.error);
  }
  const studentClass = result?.ok ? result.data : undefined;
  if (mode === "edit" && !studentClass) notFound();
  const initialDate = getDateOnlyToday(
    profile.teacherTimeZone,
    studentClass ? new Date(studentClass.scheduledAt) : new Date(),
  )!;
  const height = presentation === "page"
    ? "min-h-0 flex-1 [@media(max-height:36rem)]:py-4"
    : "h-[calc(92dvh-2rem)] min-h-[26rem] sm:h-[calc(100dvh-2rem)]";

  return (
    <article className={`flex flex-col p-4 sm:p-8 ${height}`}>
      <div className="shrink-0 pe-10">
        <h1 className="text-3xl font-black tracking-tight sm:text-4xl">
          {t(`${mode}.title`)}
        </h1>
        <p className="mt-2 hidden text-muted-foreground sm:block">{profile.student.name}</p>
      </div>
      <ClassForm
        teacherId={profile.teacherId}
        studentId={studentId}
        studentLevel={profile.student.level}

        studentClass={studentClass}
        timeZone={profile.teacherTimeZone}
        studentSince={profile.student.studentSince}
        studentIsActive={profile.student.isActive}
        hourlyRateMinor={profile.student.hourlyRateMinor}
        currency={profile.currency}
        initialDate={initialDate}
      />
    </article>
  );
}
