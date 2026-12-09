import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire, type ResolveHook } from "node:module";
import test from "node:test";

type SqlValue = string | number | null;
type SqlRow = Record<string, SqlValue>;
type SqliteStatement = {
  all(...values: SqlValue[]): SqlRow[];
  setReturnArrays(enabled: boolean): void;
};
type SqliteDatabase = {
  exec(sql: string): void;
  prepare(sql: string): SqliteStatement;
  close(): void;
};
const require = createRequire(import.meta.url);
const { DatabaseSync } = require("node:sqlite") as {
  DatabaseSync: new (filename: string) => SqliteDatabase;
};
const { registerHooks } = require("node:module") as {
  registerHooks(hooks: { resolve: ResolveHook }): { deregister(): void };
};

async function loadLessonOperations() {
  const hook = registerHooks({
    resolve(specifier, context, nextResolve) {
      return nextResolve(
        specifier === "server-only"
          ? require.resolve("next/dist/compiled/server-only/empty")
          : specifier,
        context,
      );
    },
  });
  try {
    const { createDb } = await import("../../db");
    const { getTeacherClassLesson, saveTeacherClassLesson } = await import("../../lib/classes/lessons");
    const { getTeacherClassTimeline, listTeacherClassesPage } = await import("../../lib/classes/queries");
    return { createDb, getTeacherClassLesson, saveTeacherClassLesson, getTeacherClassTimeline, listTeacherClassesPage };
  } finally {
    hook.deregister();
  }
}

function sqliteBinding(sqlite: SqliteDatabase) {
  return {
    prepare: (query: string) => ({
      bind: (...values: SqlValue[]) => ({
        all: () => ({ results: sqlite.prepare(query).all(...values) }),
        raw: () => {
          const statement = sqlite.prepare(query);
          statement.setReturnArrays(true);
          return statement.all(...values);
        },
      }),
    }),
    batch: async (statements: { all(): { results: SqlRow[] } }[]) => {
      sqlite.exec("BEGIN");
      try {
        const results = statements.map((statement) => statement.all());
        sqlite.exec("COMMIT");
        return results;
      } catch (error) {
        sqlite.exec("ROLLBACK");
        throw error;
      }
    },
  } as unknown as D1Database;
}

const migration = (file: string) =>
  readFileSync(new URL(`../../drizzle/${file}`, import.meta.url), "utf8")
    .replaceAll("--> statement-breakpoint", "");

test("links one teacher-owned lesson and retains it when the class is deleted", async (t) => {
  const sqlite = new DatabaseSync(":memory:");
  t.after(() => sqlite.close());
  sqlite.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE user (id text PRIMARY KEY, currency text DEFAULT 'USD');
    CREATE TABLE student (
      id text PRIMARY KEY, teacher_id text NOT NULL REFERENCES user(id),
      hourly_rate_minor integer DEFAULT 1001, name text NOT NULL, updated_at integer DEFAULT 0
    );
    INSERT INTO user (id) VALUES ('teacher-1'), ('teacher-2');
    INSERT INTO student (id, teacher_id, name) VALUES
      ('student-1', 'teacher-1', 'Ana'), ('student-2', 'teacher-1', 'Diego'),
      ('student-3', 'teacher-2', 'Eva');
  `);
  sqlite.exec(migration("0009_clean_dust.sql"));
  sqlite.exec(`
    INSERT INTO student_class (
      id, teacher_id, student_id, scheduled_at, duration_minutes,
      hourly_rate_snapshot_minor, currency, charge_minor, status
    ) VALUES
      ('class-1', 'teacher-1', 'student-1', 1796216400000, 60, 1001, 'USD', 1001, 'completed'),
      ('class-2', 'teacher-2', 'student-3', 1796216400000, 60, 1001, 'USD', 1001, 'scheduled');
  `);
  const existingFields = "id, teacher_id, student_id, scheduled_at, status, charge_minor, updated_at";
  const before = sqlite.prepare(`SELECT ${existingFields} FROM student_class ORDER BY id`).all();
  sqlite.exec(migration("0010_salty_carnage.sql"));
  assert.deepEqual(sqlite.prepare(`SELECT ${existingFields} FROM student_class ORDER BY id`).all(), before);
  assert.deepEqual(
    sqlite.prepare("SELECT lesson_id FROM student_class ORDER BY id").all().map((row) => row.lesson_id),
    [null, null],
  );

  sqlite.exec(`
    INSERT INTO lesson (id, teacher_id, title, level, readiness, updated_at)
    VALUES ('prior-lesson', 'teacher-2', 'Existing lesson', 'A1', 'published', 123);
  `);
  const priorLesson = sqlite.prepare("SELECT * FROM lesson WHERE id = 'prior-lesson'").all()[0];
  sqlite.exec(migration("0011_lesson_markdown.sql"));
  assert.deepEqual(
    { ...sqlite.prepare("SELECT * FROM lesson WHERE id = 'prior-lesson'").all()[0] },
    { ...priorLesson, markdown: null },
  );
  assert.deepEqual(sqlite.prepare(`SELECT ${existingFields} FROM student_class ORDER BY id`).all(), before);

  const { createDb, getTeacherClassLesson, saveTeacherClassLesson, getTeacherClassTimeline, listTeacherClassesPage } =
    await loadLessonOperations();
  const db = createDb(sqliteBinding(sqlite));
  const target = { studentId: "student-1", classId: "class-1" };
  const draft = { title: null, level: "B1", readiness: "draft", markdown: "# ¡Hola!  \n\n**Objetivo**" } as const;
  assert.deepEqual(await getTeacherClassLesson(db, "teacher-1", target), { lesson: null });
  assert.equal(await getTeacherClassLesson(db, "teacher-2", target), undefined);
  assert.equal(await saveTeacherClassLesson(db, "teacher-2", target, draft), null);
  assert.equal(await saveTeacherClassLesson(db, "teacher-1", { ...target, studentId: "student-2" }, draft), null);
  assert.deepEqual(await saveTeacherClassLesson(db, "teacher-1", target, draft), draft);
  const now = new Date("2026-12-03T00:00:00Z");
  const first = await getTeacherClassTimeline(db, "teacher-1", { studentId: "student-1", limit: 20 }, now);
  assert.deepEqual(first?.past[0]?.lesson, { title: null, readiness: "draft" });
  assert.equal(first?.past[0]?.status, "completed");

  const published = { title: "Daily routine", level: "C1", readiness: "published" } as const;
  const publishedWithMarkdown = { ...published, markdown: draft.markdown };
  assert.deepEqual(await saveTeacherClassLesson(db, "teacher-1", target, published), publishedWithMarkdown);
  assert.deepEqual(await getTeacherClassLesson(db, "teacher-1", target), { lesson: publishedWithMarkdown });
  assert.deepEqual(await saveTeacherClassLesson(db, "teacher-1", target, { ...published, markdown: null }), {
    ...published, markdown: null,
  });
  const updated = await getTeacherClassTimeline(db, "teacher-1", { studentId: "student-1", limit: 20 }, now);
  assert.notEqual(updated?.revision, first?.revision);
  const page = await listTeacherClassesPage(db, "teacher-1", {
    studentId: "student-1", direction: "earlier", limit: 20,
    cursor: { id: "cursor", scheduledAt: now.toISOString() },
  });
  assert.deepEqual(page?.classes[0]?.lesson, { title: "Daily routine", readiness: "published" });
  assert.deepEqual(await getTeacherClassLesson(db, "teacher-2", { studentId: "student-3", classId: "class-2" }), { lesson: null });

  sqlite.exec("DELETE FROM student_class WHERE id = 'class-1'");
  assert.equal(await getTeacherClassLesson(db, "teacher-1", target), undefined);
  assert.deepEqual(sqlite.prepare("SELECT teacher_id, title FROM lesson WHERE teacher_id = 'teacher-1'").all().map((row) => ({ ...row })), [
    { teacher_id: "teacher-1", title: "Daily routine" },
  ]);
});
