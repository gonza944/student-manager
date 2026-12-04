"use server";

import { revalidatePath } from "next/cache";

import { getDb } from "@/db";
import { isScheduleConflict } from "@/lib/classes/conflicts";
import {
  createStudentClassInputSchema,
  setStudentClassStatusInputSchema,
  studentClassIdInputSchema,
  updateStudentClassInputSchema,
  type StudentClassDto,
} from "@/lib/classes/contracts";
import { lessonFieldsSchema, type LessonFields } from "@/lib/classes/lesson-contracts";
import { saveTeacherClassLesson } from "@/lib/classes/lessons";
import {
  createTeacherStudentClass,
  deleteTeacherStudentClass,
  setTeacherStudentClassStatus,
  updateTeacherStudentClass,
} from "@/lib/classes/mutations";

import {
  getTeacherContext,
  validationError,
  type ClassActionResult,
} from "./action-context";

function revalidateClassPaths(studentId: string, classId: string) {
  revalidatePath("/");
  revalidatePath(`/students/${studentId}`);
  revalidatePath(`/students/${studentId}/classes/${classId}/edit`);
  revalidatePath(`/schedule/${studentId}/classes/${classId}/edit`);
}

export async function createStudentClassAction(
  input: unknown,
): Promise<ClassActionResult<StudentClassDto>> {
  const parsed = createStudentClassInputSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error);
  const context = await getTeacherContext();
  if (!context.ok) return context;

  try {
    const result = await createTeacherStudentClass(
      await getDb(),
      context.teacherId,
      parsed.data,
    );
    if (result.status === "notFound") return { ok: false, error: "notFound" };
    if (result.status === "inactive") {
      return { ok: false, error: "inactiveStudent" };
    }
    if (result.status === "invalidDate") {
      return { ok: false, error: "invalidClassDate" };
    }
    if (result.status === "invalidInterval") {
      return { ok: false, error: "invalidClassInterval" };
    }
    if (!result.data) throw new Error("Class creation returned no class.");

    revalidateClassPaths(result.data.studentId, result.data.id);
    return { ok: true, data: result.data };
  } catch (error) {
    if (isScheduleConflict(error)) {
      return { ok: false, error: "scheduleConflict" };
    }
    throw error;
  }
}

export async function updateStudentClassAction(
  input: unknown,
): Promise<ClassActionResult<StudentClassDto>> {
  const parsed = updateStudentClassInputSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error);
  const context = await getTeacherContext();
  if (!context.ok) return context;
  const result = await updateClass(await getDb(), context.teacherId, parsed.data);
  if (result.ok) revalidateClassPaths(result.data.studentId, result.data.id);
  return result;
}

async function updateClass(
  db: Awaited<ReturnType<typeof getDb>>,
  teacherId: string,
  input: Parameters<typeof updateTeacherStudentClass>[2],
): Promise<ClassActionResult<StudentClassDto>> {
  try {
    const result = await updateTeacherStudentClass(db, teacherId, input);
    if (result.status === "notFound") return { ok: false, error: "notFound" };
    if (result.status === "invalidDate") {
      return { ok: false, error: "invalidClassDate" };
    }
    if (result.status === "invalidInterval") {
      return { ok: false, error: "invalidClassInterval" };
    }
    if (!result.data) throw new Error("Class update returned no class.");

    return { ok: true, data: result.data };
  } catch (error) {
    if (isScheduleConflict(error)) {
      return { ok: false, error: "scheduleConflict" };
    }
    throw error;
  }
}

function editSectionResult<T>(
  result: PromiseSettledResult<ClassActionResult<T>>,
): PromiseSettledResult<T> {
  if (result.status === "rejected") return { status: "rejected", reason: "general" };
  return result.value.ok
    ? { status: "fulfilled", value: result.value.data }
    : { status: "rejected", reason: result.value.error };
}

export async function updateClassAndLessonAction(input: unknown, lesson: unknown) {
  const target = studentClassIdInputSchema.safeParse(input);
  const auth = await getTeacherContext();
  if (!target.success || !auth.ok) {
    const failure = {
      status: "rejected" as const,
      reason: !auth.ok ? auth.error : "validation",
    };
    return { classResult: failure, lessonResult: failure };
  }

  const schedule = updateStudentClassInputSchema.safeParse(input);
  const fields = lessonFieldsSchema.safeParse(lesson);
  const db = await getDb();
  const [classWrite, lessonWrite] = await Promise.allSettled([
    schedule.success
      ? updateClass(db, auth.teacherId, schedule.data)
      : validationError(schedule.error),
    fields.success
      ? saveTeacherClassLesson(db, auth.teacherId, target.data, fields.data)
        .then((data): ClassActionResult<LessonFields> => data
          ? { ok: true, data }
          : { ok: false, error: "notFound" })
      : validationError(fields.error),
  ]);
  const classResult = editSectionResult(classWrite);
  const lessonResult = editSectionResult(lessonWrite);
  if (classResult.status === "fulfilled" || lessonResult.status === "fulfilled") {
    revalidateClassPaths(target.data.studentId, target.data.classId);
  }
  return { classResult, lessonResult };
}

export async function setStudentClassStatusAction(
  input: unknown,
): Promise<ClassActionResult<StudentClassDto>> {
  const parsed = setStudentClassStatusInputSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error);
  const context = await getTeacherContext();
  if (!context.ok) return context;

  try {
    const data = await setTeacherStudentClassStatus(
      await getDb(),
      context.teacherId,
      parsed.data,
    );
    if (!data) return { ok: false, error: "notFound" };

    revalidateClassPaths(data.studentId, data.id);
    return { ok: true, data };
  } catch (error) {
    if (isScheduleConflict(error)) {
      return { ok: false, error: "scheduleConflict" };
    }
    throw error;
  }
}

export async function deleteStudentClassAction(
  input: unknown,
): Promise<ClassActionResult<{ id: string }>> {
  const parsed = studentClassIdInputSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error);
  const context = await getTeacherContext();
  if (!context.ok) return context;

  const data = await deleteTeacherStudentClass(
    await getDb(),
    context.teacherId,
    parsed.data.studentId,
    parsed.data.classId,
  );
  if (!data) return { ok: false, error: "notFound" };

  revalidateClassPaths(data.studentId, data.id);
  return { ok: true, data: { id: data.id } };
}
