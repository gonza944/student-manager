"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";

import { StudentDropdown } from "@/app/students/add/components/student-dropdown";
import {
  ToggleGroup,
  ToggleGroupItem,
} from "@/components/animate-ui/components/radix/toggle-group";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  lessonReadinessValues,
  type LessonFields,
} from "@/lib/classes/lesson-contracts";
import { studentLevels } from "@/lib/students/contracts";

const levelOptions = studentLevels.map((level) => ({
  value: level,
  label: level,
}));

export function ClassLessonFields({
  fields,
  focusTitle,
  onChange,
}: {
  fields: LessonFields;
  focusTitle: boolean;
  onChange: (fields: LessonFields, debounce?: boolean) => void;
}) {
  const t = useTranslations("Classes.lesson");
  const titleRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focusTitle) titleRef.current?.focus();
  }, [focusTitle]);

  return (
    <div className="flex min-h-full flex-col gap-3">
      <div className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)] items-end gap-3 sm:grid-cols-[minmax(0,1fr)_7rem_15rem]">
        <div className="col-span-2 min-w-0 space-y-2 sm:col-span-1">
          <Label htmlFor="lesson-title">{t("title")}</Label>
          <Input
            id="lesson-title"
            className="h-12"
            ref={titleRef}
            value={fields.title ?? ""}
            maxLength={120}
            onChange={(event) =>
              onChange({ ...fields, title: event.target.value })
            }
          />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <Label htmlFor="lesson-level">{t("level")}</Label>
          <StudentDropdown
            id="lesson-level"
            label={t("level")}
            value={fields.level}
            options={levelOptions}
            onValueChange={(level) => onChange({ ...fields, level })}
          />
        </div>
        <fieldset className="min-w-0">
          <legend className="mb-2 text-sm leading-none font-medium">
            {t("status")}
          </legend>
          <ToggleGroup
            type="single"
            aria-label={t("status")}
            value={fields.readiness}
            className="grid h-12 w-full grid-cols-2 items-stretch py-px"
            onValueChange={(readiness) => {
              if (readiness === "draft" || readiness === "published") {
                onChange({ ...fields, readiness });
              }
            }}
          >
            {lessonReadinessValues.map((readiness) => (
              <ToggleGroupItem
                key={readiness}
                value={readiness}
                className="w-full"
              >
                {t(readiness)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </fieldset>
      </div>
      <div className="flex min-h-36 flex-1 flex-col gap-2">
        <Label htmlFor="lesson-markdown">{t("markdown")}</Label>
        <Textarea
          id="lesson-markdown"
          className="min-h-36 flex-1"
          value={fields.markdown ?? ""}
          onChange={(event) =>
            onChange({ ...fields, markdown: event.target.value || null }, true)
          }
        />
      </div>
    </div>
  );
}
