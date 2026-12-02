"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import { StudentDropdown } from "@/app/students/add/components/student-dropdown";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  lessonReadinessValues,
  type LessonFields,
} from "@/lib/classes/lesson-contracts";
import { studentLevels } from "@/lib/students/contracts";

const levelOptions = studentLevels.map((level) => ({ value: level, label: level }));

export function ClassLessonFields({
  fields,
  dirty,
  focusTitle,
  onChange,
}: {
  fields: LessonFields;
  dirty: boolean;
  focusTitle: boolean;
  onChange: (fields: LessonFields) => void;
}) {
  const t = useTranslations("Classes.lesson");
  const titleRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focusTitle) titleRef.current?.focus();
  }, [focusTitle]);

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-2 sm:col-span-2">
        <Label htmlFor="lesson-title">{t("title")}</Label>
        <Input
          id="lesson-title"
          ref={titleRef}
          value={fields.title ?? ""}
          maxLength={120}
          onChange={(event) => onChange({ ...fields, title: event.target.value })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="lesson-level">{t("level")}</Label>
        <StudentDropdown
          id="lesson-level"
          label={t("level")}
          value={fields.level}
          options={levelOptions}
          onValueChange={(level) => onChange({ ...fields, level })}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="lesson-readiness">{t("status")}</Label>
        <StudentDropdown
          id="lesson-readiness"
          label={t("status")}
          value={fields.readiness}
          options={lessonReadinessValues.map((value) => ({ value, label: t(value) }))}
          onValueChange={(readiness) => onChange({ ...fields, readiness })}
        />
      </div>
      {dirty ? <p className="text-sm text-muted-foreground sm:col-span-2">{t("unsaved")}</p> : null}
    </div>
  );
}
