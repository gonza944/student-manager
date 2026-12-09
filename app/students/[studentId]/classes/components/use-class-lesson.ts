"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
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
    left.level === right.level && left.readiness === right.readiness &&
    (left.markdown === undefined || left.markdown === right.markdown);
}

export function useClassLesson(teacherId: string, studentId: string, classId?: string) {
  const queryClient = useQueryClient();
  const keyFor = (id?: string) => `lesson-draft:${teacherId}:${studentId}:${id ?? "new"}`;
  const legacyKey = keyFor();
  const key = keyFor(classId ?? "unscheduled:new");
  const fallbackKey = classId ? keyFor(`${classId}:new`) : null;
  const stored = useSyncExternalStore(subscribeToStorage, () => {
    const current = getDraft(key) ?? (fallbackKey ? getDraft(fallbackKey) : null);
    if (current !== null) return current;
    const legacy = getDraft(legacyKey);
    return parseDraft(legacy)?.classId === classId ? legacy : null;
  }, noStoredDraft);
  const storedDraft = parseDraft(stored);
  const [edited, setEdited] = useState<{ key: string; draft: LessonDraft | null }>();
  const draft = edited?.key === key ? edited.draft : storedDraft;
  const pendingWrite = useRef<{ timer: number; write: () => void } | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const flush = () => {
      const write = pendingWrite.current;
      if (!write) return;
      window.clearTimeout(write.timer);
      pendingWrite.current = null;
      write.write();
    };
    const onHidden = () => {
      if (document.visibilityState === "hidden") flush();
    };
    document.addEventListener("visibilitychange", onHidden);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", onHidden);
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, [key]);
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

  function cancelPendingWrite() {
    if (pendingWrite.current) window.clearTimeout(pendingWrite.current.timer);
    pendingWrite.current = null;
    setPending(false);
  }

  function clearStoredDraft() {
    setStoredDraft(key, null);
    if (fallbackKey) setStoredDraft(fallbackKey, null);
    const legacy = parseDraft(getDraft(legacyKey));
    if (legacy && legacy.classId === classId) setStoredDraft(legacyKey, null);
  }

  function change(fields: LessonFields, debounce = false) {
    cancelPendingWrite();
    const next = { fields };
    if (sameLesson(fields, query.data)) {
      clearStoredDraft();
    } else {
      const write = () => {
        const target = fallbackKey && getDraft(key) === null && getDraft(fallbackKey) !== null
          ? fallbackKey : key;
        setStoredDraft(target, next);
        setPending(false);
      };
      if (debounce) {
        const timer = window.setTimeout(() => {
          pendingWrite.current = null;
          write();
        }, 400);
        pendingWrite.current = { timer, write };
        setPending(true);
      } else {
        write();
      }
    }
    setEdited({ key, draft: next });
  }

  function clear() {
    cancelPendingWrite();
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
    cancelPendingWrite();
    clearStoredDraft();
    const persisted = setStoredDraft(nextKey, moved) ||
      setStoredDraft(keyFor(`${id}:new`), moved);
    setEdited({ key: nextKey, draft: moved });
    return persisted;
  }

  return {
    fields: draft ? {
      ...draft.fields,
      markdown: draft.fields.markdown === undefined ? query.data?.markdown : draft.fields.markdown,
    } : query.data ?? null,
    pending,
    dirty: draft !== null && !sameLesson(draft.fields, query.data),
    stored: draft !== null && storedDraft !== null &&
      draft.fields.title === storedDraft.fields.title &&
      draft.fields.level === storedDraft.fields.level &&
      draft.fields.readiness === storedDraft.fields.readiness &&
      draft.fields.markdown === storedDraft.fields.markdown,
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
