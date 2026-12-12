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
import {
  lessonReadinessValues,
  type LessonFields,
} from "@/lib/classes/lesson-contracts";
import { studentLevels } from "@/lib/students/contracts";

import { LessonMarkdownEditor } from "./lesson-markdown-editor";

const levelOptions = studentLevels.map((level) => ({
  value: level,
  label: level,
}));

export function ClassLessonFields({
  fields,
  focusTitle,
  disabled,
  onChange,
}: {
  fields: LessonFields;
  focusTitle: boolean;
  disabled: boolean;
  onChange: (fields: LessonFields, debounce?: boolean) => void;
}) {
  const t = useTranslations("Classes.lesson");
  const titleRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (focusTitle) titleRef.current?.focus();
  }, [focusTitle]);

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="grid shrink-0 grid-cols-[minmax(0,7rem)_minmax(0,1fr)] items-end gap-3 sm:grid-cols-[minmax(0,1fr)_7rem_15rem]">
        <div className="col-span-2 min-w-0 space-y-2 sm:col-span-1">
          <Label htmlFor="lesson-title">{t("title")}</Label>
          <Input
            id="lesson-title"
            className="h-10 sm:h-12"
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
            compactOnMobile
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
            className="grid h-10 w-full grid-cols-2 items-stretch py-px sm:h-12"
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
                className="min-h-0 w-full sm:min-h-10"
              >
                {t(readiness)}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </fieldset>
      </div>
      <LessonMarkdownEditor
        disabled={disabled}
        value={fields.markdown ?? ""}
        onChange={(markdown) => onChange({ ...fields, markdown: markdown || null }, true)}
      />
    </div>
  );
}
