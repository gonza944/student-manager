"use client";

import { useLocale, useTranslations } from "next-intl";
import { BookOpen02Icon, Clock03Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { Badge } from "@/components/ui/badge";
import type { StudentClassTimelineItem } from "@/lib/classes/contracts";
import type { TimelineOrientation } from "@/components/timeline/layout";

export function ClassSummary({
  studentClass,
  showStudentName,
  timeZone,
  orientation,
  above,
}: {
  studentClass: StudentClassTimelineItem;
  showStudentName: boolean;
  timeZone: string;
  orientation: TimelineOrientation;
  above: boolean;
}) {
  const locale = useLocale();
  const t = useTranslations("Classes");
  const lesson = studentClass.lesson;
  const published = lesson?.readiness === "published";
  const lessonTitle = lesson?.title?.trim() || (published ? t("lesson.timeline.ready") : null);
  const charge = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: studentClass.currency,
    currencyDisplay: "code",
  });
  const fractionDigits = charge.resolvedOptions().maximumFractionDigits ?? 2;
  const dateTime = new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone,
  });
  return (
    <>
      <span
        className={`rounded-full border border-border bg-card px-3 py-1.5 text-sm font-bold ${orientation === "horizontal" ? `absolute left-1/2 -translate-x-1/2 whitespace-nowrap ${above ? "-bottom-12" : "-top-12"}` : "mb-2 max-w-full"}`}
      >
        {dateTime.format(new Date(studentClass.scheduledAt))}
      </span>
      {showStudentName ? (
        <span className="mb-1 w-full truncate text-lg font-bold" title={studentClass.studentName}>
          {studentClass.studentName}
        </span>
      ) : null}
      <span className="text-sm font-bold">
        {charge.format(studentClass.chargeMinor / 10 ** fractionDigits)}
      </span>
      <span className="mt-2 flex items-center justify-center gap-2 text-sm text-muted-foreground dark:group-hover/class-entry:text-secondary-foreground">
        <HugeiconsIcon icon={Clock03Icon} aria-hidden="true" />
        {t("duration", { minutes: studentClass.durationMinutes })}
      </span>
      {lessonTitle ? (
        <span className={`mt-2 inline-flex max-w-full items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm font-bold ${published ? "bg-accent text-accent-foreground" : "text-foreground ring-1 ring-accent ring-inset"}`}>
          <HugeiconsIcon icon={BookOpen02Icon} className="size-4 shrink-0" aria-hidden="true" />
          <span className="truncate" title={lessonTitle}>{lessonTitle}</span>
        </span>
      ) : null}
      <Badge
        variant={
          studentClass.status === "completed"
            ? "success"
            : studentClass.status === "cancelled"
              ? "destructive"
              : "outline"
        }
        className={
          studentClass.status === "cancelled"
            ? "mt-2 border-destructive/20 bg-destructive/10 text-sm text-red-600 dark:text-red-200"
            : "mt-2 text-sm"
        }
      >
        {t(`statuses.${studentClass.status}`)}
      </Badge>
    </>
  );
}
