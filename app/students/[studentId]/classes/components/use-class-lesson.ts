"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, useSyncExternalStore } from "react";
import { z } from "zod";

import { lessonFieldsSchema, type LessonFields } from "@/lib/classes/lesson-contracts";
import { readAppData } from "@/lib/reads/client";

const draftSchema = z.object({
  fields: lessonFieldsSchema,
  saveFailed: z.boolean().optional(),
  classId: z.string().optional(),
});
type LessonDraft = z.output<typeof draftSchema>;

const noStoredDraft = () => null;
const lessonKey = (studentId: string, classId?: string) => ["class-lesson", studentId, classId] as const;

function subscribeToStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getDraft(key: string) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function setStoredDraft(key: string, draft: LessonDraft | null) {
  try {
    if (draft) sessionStorage.setItem(key, JSON.stringify(draft));
    else sessionStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

function parseDraft(stored: string | null): LessonDraft | null {
  if (!stored) return null;
  try {
    const result = draftSchema.safeParse(JSON.parse(stored));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

function sameLesson(left: LessonFields, right: LessonFields | null | undefined) {
  return right && (left.title?.trim() || null) === right.title &&
    left.level === right.level && left.readiness === right.readiness;
}

export function useClassLesson(teacherId: string, studentId: string, classId?: string) {
  const queryClient = useQueryClient();
  const keyFor = (id?: string) => `lesson-draft:${teacherId}:${studentId}:${id ?? "new"}`;
  const newKey = keyFor();
  const key = keyFor(classId);
  const stored = useSyncExternalStore(subscribeToStorage, () => {
    const newDraft = getDraft(newKey);
    const matchingNewDraft = parseDraft(newDraft)?.classId === classId ? newDraft : null;
    return classId ? getDraft(key) ?? matchingNewDraft : matchingNewDraft;
  }, noStoredDraft);
  const storedDraft = parseDraft(stored);
  const [edited, setEdited] = useState<{ key: string; draft: LessonDraft | null }>();
  const draft = edited?.key === key ? edited.draft : storedDraft;
  const query = useQuery({
    queryKey: lessonKey(studentId, classId),
    enabled: classId !== undefined,
    queryFn: ({ signal }) => readAppData(
      "/api/reads/class-lesson",
      { studentId, classId },
      lessonFieldsSchema.nullable(),
      signal,
    ),
  });

  function clearStoredDraft() {
    if (classId) setStoredDraft(key, null);
    if (parseDraft(getDraft(newKey))?.classId === classId) {
      setStoredDraft(newKey, null);
    }
  }

  function change(fields: LessonFields) {
    const next = { fields };
    if (sameLesson(fields, query.data)) {
      clearStoredDraft();
    } else if (classId && parseDraft(getDraft(newKey))?.classId === classId) {
      setStoredDraft(newKey, { ...next, classId });
    } else {
      setStoredDraft(key, next);
    }
    setEdited({ key, draft: next });
  }

  function clear() {
    clearStoredDraft();
    setEdited({ key, draft: null });
  }

  function acceptSaved(id: string, fields: LessonFields) {
    queryClient.setQueryData(lessonKey(studentId, id), fields);
    clear();
  }

  function moveAfterClassSave(id: string) {
    if (!draft) return false;
    const moved = { fields: draft.fields, saveFailed: true };
    const nextKey = keyFor(id);
    let persisted = setStoredDraft(nextKey, moved);
    if (persisted) {
      setStoredDraft(newKey, null);
    } else {
      persisted = setStoredDraft(newKey, { ...moved, classId: id });
      if (!persisted) setStoredDraft(newKey, null);
    }
    setEdited({ key: nextKey, draft: moved });
    return persisted;
  }

  return {
    fields: draft?.fields ?? query.data ?? null,
    dirty: draft !== null && !sameLesson(draft.fields, query.data),
    stored: draft !== null && storedDraft !== null &&
      draft.fields.title === storedDraft.fields.title &&
      draft.fields.level === storedDraft.fields.level &&
      draft.fields.readiness === storedDraft.fields.readiness,
    saveFailed: draft?.saveFailed ?? false,
    ready: classId === undefined || query.data !== undefined,
    readError: query.isError,
    retryRead: query.refetch,
    change,
    clear,
    acceptSaved,
    moveAfterClassSave,
  };
}
