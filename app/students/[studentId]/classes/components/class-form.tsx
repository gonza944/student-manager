"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { StudentDatePicker } from "@/app/students/add/components/student-date-picker";
import { saveClassLessonAction } from "@/app/students/classes/lesson-actions";
import { getClassEditHref, getClassFormReturnHref } from "@/app/students/classes/navigation";
import {
  createStudentClassAction,
  updateClassAndLessonAction,
  updateStudentClassAction,
} from "@/app/students/classes/mutation-actions";
import { classTimelineQueryKey } from "@/app/students/queries/class-timeline-query-key";
import { toMinorUnits } from "@/app/students/utils/to-minor-units";
import { Button } from "@/components/ui/button";
import { DeleteConfirmation } from "@/components/delete-confirmation";
import { useFormCloseGuard } from "@/components/route-form-modal";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { saveClassFormChanges } from "@/lib/classes/class-form-save";
import { calculateClassChargeMinor } from "@/lib/classes/charge";
import {
  classAvailabilityInputSchema,
  classAvailabilitySchema,
  createStudentClassInputSchema,
  updateStudentClassInputSchema,
  type StudentClassDto,
} from "@/lib/classes/contracts";
import {
  getClassPreferredTime,
  getClassTimeOptions,
} from "@/lib/classes/time-options";
import { lessonFieldsSchema, type LessonFields } from "@/lib/classes/lesson-contracts";
import { getDateOnlyToday } from "@/lib/students/contracts";
import { readAppData } from "@/lib/reads/client";

import { ClassFormSections } from "./class-form-sections";
import { ClassDayGrid } from "./class-day-grid";
import { ClassLessonFields } from "./class-lesson-fields";
import { useClassLesson } from "./use-class-lesson";

export function ClassForm({
  teacherId,
  studentId,
  studentLevel,
  studentClass: initialClass,
  timeZone,
  studentSince,
  studentIsActive,
  hourlyRateMinor,
  currency,
  initialDate,
}: {
  teacherId: string;
  studentId: string;
  studentLevel: LessonFields["level"];
  studentClass?: StudentClassDto;
  timeZone: string;
  studentSince: string;
  studentIsActive: boolean;
  hourlyRateMinor: number;
  currency: string;
  initialDate: string;
}) {
  const t = useTranslations("Classes");
  const locale = useLocale();
  const router = useRouter();
  const fromDashboard = useSearchParams().get("from") === "dashboard";
  const returnHref = getClassFormReturnHref(studentId, fromDashboard);
  const queryClient = useQueryClient();
  const [studentClass, setStudentClass] = useState(initialClass);
  const baselineDate = studentClass
    ? getDateOnlyToday(timeZone, new Date(studentClass.scheduledAt))
    : initialDate;
  const lesson = useClassLesson(teacherId, studentId, studentClass?.id);
  const money = new Intl.NumberFormat(locale, {
    style: "currency",
    currency: studentClass?.currency ?? currency,
    currencyDisplay: "code",
  });
  const fractionDigits = money.resolvedOptions().maximumFractionDigits ?? 2;
  const factor = 10 ** fractionDigits;
  const [date, setDate] = useState(initialDate);
  const [scheduledAt, setScheduledAt] = useState(
    studentClass?.scheduledAt ?? "",
  );
  const [duration, setDuration] = useState(
    String(studentClass?.durationMinutes ?? 60),
  );
  const initialCharge = String(
    (studentClass?.chargeMinor ??
      calculateClassChargeMinor(hourlyRateMinor, 60)) / factor,
  );
  const [charge, setCharge] = useState(initialCharge);
  const [clientError, setClientError] = useState<
    "" | "validation" | "scheduleConflict" | "availability" | "general"
  >("");
  const [lessonError, setLessonError] = useState(false);
  const [focusLessonTitle, setFocusLessonTitle] = useState(false);
  const [expandedSection, setExpandedSection] = useState<string>();
  const [discardDestination, setDiscardDestination] = useState<string>();
  const [saved, setSaved] = useState(false);
  const [openedAt] = useState(() => new Date());
  const registerCloseGuard = useFormCloseGuard();
  const classDirty =
    date !== baselineDate ||
      scheduledAt !== (studentClass?.scheduledAt ?? "") ||
      duration !== String(studentClass?.durationMinutes ?? 60) ||
      (charge.trim() === "" || Number(charge) !== Number(initialCharge));
  const dirty = !saved && (classDirty || lesson.dirty);
  const warnOnUnload = !saved && (classDirty || (lesson.dirty && !lesson.pending && !lesson.stored));
  const durationMinutes = Number(duration);
  const validDuration =
    Number.isSafeInteger(durationMinutes) &&
    durationMinutes > 0 &&
    durationMinutes % 5 === 0 &&
    durationMinutes <= 1500;
  const validDate =
    classAvailabilityInputSchema.safeParse({ localDate: date }).success &&
    (date >= studentSince ||
      (studentClass &&
        date === baselineDate &&
        scheduledAt === studentClass?.scheduledAt &&
        durationMinutes === studentClass.durationMinutes));
  const inactive = !studentClass && !studentIsActive;
  const availability = useQuery({
    queryKey: ["class-availability", date, studentClass?.id ?? null],
    enabled: validDate && !inactive,
    queryFn: ({ signal }) =>
      readAppData(
        "/api/reads/class-availability",
        { localDate: date, excludeClassId: studentClass?.id ?? null },
        classAvailabilitySchema,
        signal,
      ),
    staleTime: 0,
  });
  const options =
    availability.data && validDuration
      ? getClassTimeOptions(
          studentClass?.status === "cancelled"
            ? { ...availability.data, intervals: [] }
            : availability.data,
          durationMinutes,
          timeZone,
          locale,
        )
      : [];
  const preferredTime = availability.data
    ? getClassPreferredTime(availability.data, timeZone, openedAt)
    : openedAt.getTime();
  const selected = options.find((option) => option.value === scheduledAt);
  const intervalValid = selected && !selected.disabled;
  const calculatedCharge = validDuration
    ? calculateClassChargeMinor(
        studentClass?.hourlyRateSnapshotMinor ?? hourlyRateMinor,
        durationMinutes,
      )
    : 0;
  const durationChanged =
    studentClass && durationMinutes !== studentClass.durationMinutes;
  const chargeMinor = durationChanged
    ? calculatedCharge
    : toMinorUnits(charge, fractionDigits);
  const validCharge =
    durationChanged ||
    (charge.trim() !== "" &&
      Number.isFinite(Number(charge)) &&
      Number(charge) >= 0 &&
      chargeMinor <= 100_000_000);
  function changeDuration(value: string) {
    setDuration(value);
    const nextDuration = Number(value);
    if (
      !studentClass &&
      Number.isSafeInteger(nextDuration) &&
      nextDuration > 0 &&
      nextDuration % 5 === 0 &&
      nextDuration !== durationMinutes
    ) {
      setCharge(
        String(
          calculateClassChargeMinor(hourlyRateMinor, nextDuration) / factor,
        ),
      );
    }
  }
  const canSaveClass = Boolean(intervalValid && validDate && validDuration && validCharge && !availability.isFetching);
  const canSaveLesson = lesson.dirty && lesson.ready && Boolean(studentClass);
  const save = useMutation({
    mutationFn: (invalidChargeStep: boolean) => {
      const input = { studentId, scheduledAt, durationMinutes, chargeMinor };
      const lessonFields = lesson.dirty && lesson.ready ? lesson.fields : null;
      if (studentClass && classDirty && canSaveClass && !invalidChargeStep && lessonFields) {
        return updateClassAndLessonAction({ ...input, classId: studentClass.id }, lessonFields);
      }

      return saveClassFormChanges({
        classId: studentClass?.id,
        saveClass: classDirty ? async () => {
          if (!validDate || !validDuration || !validCharge || invalidChargeStep) {
            throw new Error("validation");
          }
          if (availability.isFetching || !availability.data) throw new Error("availability");
          if (!intervalValid) throw new Error("scheduleConflict");

          if (studentClass) {
            const parsed = updateStudentClassInputSchema.safeParse({ ...input, classId: studentClass.id });
            if (!parsed.success) throw new Error("validation");
            const result = await updateStudentClassAction(parsed.data);
            if (!result.ok) throw new Error(result.error);
            return result.data;
          }

          const parsed = createStudentClassInputSchema.safeParse(input);
          if (!parsed.success) throw new Error("validation");
          const result = await createStudentClassAction(parsed.data);
          if (!result.ok) throw new Error(result.error);
          return result.data;
        } : undefined,
        saveLesson: lessonFields ? async (classId) => {
          const result = await saveClassLessonAction({
            studentId, classId, ...lessonFieldsSchema.parse(lessonFields),
          });
          if (!result.ok) throw new Error(result.error);
          return result.data;
        } : undefined,
      });
    },
    onError: () => setClientError("general"),
    onSuccess: async ({ classResult, lessonResult }) => {
      const savedClass = classResult?.status === "fulfilled" ? classResult.value : null;
      const lessonClassId = savedClass?.id ?? studentClass?.id;
      const savedLesson = lessonResult?.status === "fulfilled" ? lessonResult.value : null;
      const lessonPending = lesson.dirty && !savedLesson;
      const keepEditing = classResult?.status === "rejected" || lessonPending;
      const movedDraft = savedClass && !studentClass && lessonPending
        ? lesson.moveAfterClassSave(savedClass.id)
        : false;

      if (classResult?.status === "rejected") {
        const reason = classResult.reason;
        const message = reason instanceof Error ? reason.message : reason;
        if (message === "scheduleConflict") void availability.refetch();
        setClientError(
          message === "validation" || message === "scheduleConflict" || message === "availability"
            ? message
            : "general",
        );
      }

      if (savedClass) {
        if (lessonPending) {
          setStudentClass(savedClass);
          setCharge(String(savedClass.chargeMinor / factor));
        }
        toast.success(t(studentClass ? "success.updated" : "success.created"));
      }
      if (savedLesson && lessonClassId) {
        lesson.acceptSaved(lessonClassId, savedLesson);
        toast.success(t("lesson.saved"));
      }
      if (lessonResult?.status === "rejected") setLessonError(true);

      if (savedClass || savedLesson) {
        await Promise.all([
          queryClient.invalidateQueries({ queryKey: classTimelineQueryKey() }),
          savedClass ? queryClient.invalidateQueries({
            queryKey: ["class-availability"],
            refetchType: keepEditing ? "active" : "none",
          }) : null,
        ]);
      }

      if (savedClass && !studentClass && lessonPending) {
        const editHref = getClassEditHref(studentId, savedClass.id, fromDashboard);
        if (movedDraft) router.replace(editHref);
        else window.history.replaceState(null, "", editHref);
        return;
      }
      if (keepEditing) return;

      setSaved(true);
      router.push(returnHref);
    },
  });

  const error = clientError || (availability.isError ? "availability" : "");
  const expanded = expandedSection ?? (lesson.dirty ? "lesson" : "schedule");
  useEffect(() => {
    if (!warnOnUnload) return;
    const beforeUnload = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", beforeUnload);
    return () => window.removeEventListener("beforeunload", beforeUnload);
  }, [warnOnUnload]);

  useEffect(() => {
    registerCloseGuard?.(
      save.isPending ? () => {} : dirty ? (href) => setDiscardDestination(href ?? returnHref) : null,
    );
    return () => registerCloseGuard?.(null);
  }, [dirty, registerCloseGuard, returnHref, save.isPending]);

  return (
    <form
      className="mt-4 flex min-h-0 flex-1 flex-col"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        setClientError("");
        setLessonError(false);
        const chargeInput = event.currentTarget.elements.namedItem("charge");
        save.mutate(chargeInput instanceof HTMLInputElement && chargeInput.validity.stepMismatch);
      }}
    >
      <fieldset
        disabled={save.isPending || inactive}
        className="relative min-h-0 min-w-0 flex-1"
      >
        <div className="absolute inset-0 flex min-h-0 flex-col gap-4">
          <ClassFormSections
            expanded={expanded}
            onExpandedChange={setExpandedSection}
            schedule={
              <>
                <div className="grid shrink-0 grid-cols-[minmax(0,3fr)_minmax(0,2fr)] gap-4 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="class-date">{t("fields.date")}</Label>
                    <StudentDatePicker
                      id="class-date"
                      name="date"
                      value={date}
                      locale={locale}
                      timeZone={timeZone}
                      placeholder={t("fields.datePlaceholder")}
                      openLabel={t("fields.openDate")}
                      minDate={studentSince}
                      allowedDate={studentClass ? baselineDate ?? undefined : undefined}
                      limitToToday={false}
                      required
                      invalid={!validDate}
                      onValueChange={(value) => {
                        setDate(value);
                        setScheduledAt(
                          value === baselineDate && studentClass
                            ? studentClass.scheduledAt
                            : "",
                        );
                        if (value === baselineDate && studentClass) {
                          changeDuration(String(studentClass.durationMinutes));
                        }
                      }}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="class-charge">
                      {t("fields.chargeCurrency", {
                        currency: studentClass?.currency ?? currency,
                      })}
                    </Label>
                    <Input
                      id="class-charge"
                      name="charge"
                      type="number"
                      min={0}
                      step={1 / factor}
                      required
                      aria-invalid={!validCharge}
                      value={
                        durationChanged
                          ? validDuration
                            ? String(calculatedCharge / factor)
                            : ""
                          : charge
                      }
                      readOnly={Boolean(durationChanged)}
                      onChange={(event) => setCharge(event.target.value)}
                      className="h-11 rounded-xl"
                    />
                  </div>
                </div>
                {availability.isFetching ? (
                  <p className="text-sm text-muted-foreground">{t("loading")}</p>
                ) : null}
                {validDuration &&
                availability.data &&
                !availability.isFetching &&
                options.every((option) => option.disabled) ? (
                  <p className="text-sm text-muted-foreground">{t("noTimes")}</p>
                ) : null}
                {expanded === "schedule" && availability.data && validDate ? (
                  <ClassDayGrid
                    key={date}
                    allowOverlap={studentClass?.status === "cancelled"}
                    day={availability.data}
                    scheduledAt={scheduledAt}
                    durationMinutes={durationMinutes}
                    timeZone={timeZone}
                    preferredTime={preferredTime}
                    disabled={
                      save.isPending ||
                      inactive ||
                      availability.isFetching ||
                      !validDuration ||
                      date < studentSince
                    }
                    onSelect={(start, nextDuration) => {
                      setScheduledAt(start);
                      changeDuration(String(nextDuration));
                    }}
                  />
                ) : null}
              </>
            }
            lesson={lesson.fields ? (
              <ClassLessonFields
                fields={lesson.fields}
                focusTitle={focusLessonTitle}
                disabled={save.isPending || inactive || !lesson.ready}
                onChange={lesson.change}
              />
            ) : null}
          />
          {lesson.readError ? (
            <div className="flex items-center gap-3 text-sm">
              <p role="alert" className="text-destructive">{t("lesson.readError")}</p>
              <Button type="button" variant="outline" onClick={() => void lesson.retryRead()}>
                {t("actions.retry")}
              </Button>
            </div>
          ) : !lesson.ready ? (
            <p role="status" className="text-sm text-muted-foreground">{t("lesson.loading")}</p>
          ) : !lesson.fields ? (
            <Button
              type="button"
              className="self-start"
              onClick={() => {
                setExpandedSection("lesson");
                setFocusLessonTitle(true);
                lesson.change({ title: null, level: studentLevel, readiness: "draft" });
              }}
            >
              {t("lesson.add")}
            </Button>
          ) : null}
          {lessonError || lesson.saveFailed ? (
            <p role="alert" className="text-sm text-destructive">{t("lesson.saveError")}</p>
          ) : null}
          {lesson.dirty && !lesson.pending && !lesson.stored ? (
            <p role="alert" className="text-sm text-destructive">{t("lesson.storageError")}</p>
          ) : null}
          {inactive ? <p role="alert">{t("errors.inactiveStudent")}</p> : null}
          {error ? (
            <p
              id="class-form-error"
              role="alert"
              className="text-sm text-destructive"
            >
              {t(`errors.${error}`)}
            </p>
          ) : null}
          <div className="mt-auto flex shrink-0 flex-wrap justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (dirty) setDiscardDestination(returnHref);
                else router.push(returnHref);
              }}
            >
              {t("actions.discard")}
            </Button>
            <Button
              type="submit"
              disabled={save.isPending || (!(classDirty && canSaveClass) && !canSaveLesson)}
            >
              {t(save.isPending ? "actions.saving" : "actions.save")}
            </Button>
          </div>
        </div>
      </fieldset>
      <DeleteConfirmation
        open={discardDestination !== undefined}
        pending={false}
        title={t("discard.title")}
        description={t("discard.description")}
        cancelLabel={t("discard.keep")}
        confirmLabel={t("discard.confirm")}
        closeLabel={t("modal.close")}
        onOpenChange={(open) => { if (!open) setDiscardDestination(undefined); }}
        onConfirm={() => {
          lesson.clear();
          setSaved(true);
          setDiscardDestination(undefined);
          router.push(discardDestination ?? returnHref);
        }}
      />
    </form>
  );
}
