"use server";

import { revalidatePath } from "next/cache";

import { getDb } from "@/db";
import { studentClassIdInputSchema } from "@/lib/classes/contracts";
import { lessonFieldsSchema, type LessonFields } from "@/lib/classes/lesson-contracts";
import { getTeacherClassLesson, saveTeacherClassLesson } from "@/lib/classes/lessons";

import { getTeacherContext, validationError, type ClassActionResult } from "./action-context";

const saveLessonSchema = studentClassIdInputSchema.extend(lessonFieldsSchema.shape);

export async function getClassLessonAction(input: unknown): Promise<ClassActionResult<LessonFields | null>> {
  const parsed = studentClassIdInputSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error);
  const context = await getTeacherContext();
  if (!context.ok) return context;
  const row = await getTeacherClassLesson(await getDb(), context.teacherId, parsed.data);
  return row ? { ok: true, data: row.lesson } : { ok: false, error: "notFound" };
}

export async function saveClassLessonAction(input: unknown): Promise<ClassActionResult<LessonFields>> {
  const parsed = saveLessonSchema.safeParse(input);
  if (!parsed.success) return validationError(parsed.error);
  const context = await getTeacherContext();
  if (!context.ok) return context;

  const { classId, studentId, ...fields } = parsed.data;
  const data = await saveTeacherClassLesson(
    await getDb(), context.teacherId, { classId, studentId }, { ...fields, title: fields.title?.trim() || null },
  );
  if (!data) return { ok: false, error: "notFound" };

  revalidatePath(`/students/${studentId}`);
  return { ok: true, data };
}
