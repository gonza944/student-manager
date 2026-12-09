import "server-only";

import { and, eq, exists, isNull, sql } from "drizzle-orm";

import type { createDb } from "../../db";
import { studentClass } from "../../db/class-schema";
import { lesson } from "../../db/lesson-schema";
import type { LessonFields } from "./lesson-contracts";

type Database = ReturnType<typeof createDb>;
type ClassLessonTarget = { studentId: string; classId: string };

const lessonFields = {
  // Drizzle uses the first selected column to identify a missing joined row.
  readiness: lesson.readiness,
  title: lesson.title,
  level: lesson.level,
  markdown: lesson.markdown,
};

function ownedClass(teacherId: string, { studentId, classId }: ClassLessonTarget) {
  return and(
    eq(studentClass.id, classId),
    eq(studentClass.studentId, studentId),
    eq(studentClass.teacherId, teacherId),
  );
}

export async function getTeacherClassLesson(
  db: Database,
  teacherId: string,
  target: ClassLessonTarget,
) {
  const [row] = await db
    .select({ lesson: lessonFields })
    .from(studentClass)
    .leftJoin(lesson, and(
      eq(lesson.id, studentClass.lessonId),
      eq(lesson.teacherId, teacherId),
    ))
    .where(ownedClass(teacherId, target))
    .limit(1);
  return row;
}

export async function saveTeacherClassLesson(
  db: Database,
  teacherId: string,
  target: ClassLessonTarget,
  fields: LessonFields,
) {
  const title = fields.title?.trim() || null;
  const markdown = fields.markdown === "" ? null : fields.markdown;
  const scope = ownedClass(teacherId, target);
  const [current] = await db.select({ lessonId: studentClass.lessonId })
    .from(studentClass).where(scope).limit(1);
  if (!current) return null;

  const now = Date.now();
  if (current.lessonId) {
    const [saved] = await db.update(lesson)
      .set({ ...fields, title, markdown, updatedAt: sql`max(${lesson.updatedAt} + 1, ${now})` })
      .where(and(
        eq(lesson.id, current.lessonId),
        eq(lesson.teacherId, teacherId),
        exists(db.select({ id: studentClass.id }).from(studentClass)
          .where(and(scope, eq(studentClass.lessonId, current.lessonId)))),
      ))
      .returning(lessonFields);
    return saved ?? null;
  }

  const id = crypto.randomUUID();
  const unlinkedClass = and(scope, isNull(studentClass.lessonId));
  const [created, linked] = await db.batch([
    db.insert(lesson).select(sql`
      select ${id}, ${teacherId}, ${title}, ${fields.level}, ${fields.readiness}, ${now}, ${markdown ?? null}
      from ${studentClass}
      where ${unlinkedClass}
    `).returning(lessonFields),
    db.update(studentClass).set({ lessonId: id })
      .where(and(unlinkedClass, exists(db.select({ id: lesson.id }).from(lesson)
        .where(eq(lesson.id, id)))))
      .returning({ id: studentClass.id }),
  ]);
  return linked.length ? created[0] : null;
}
