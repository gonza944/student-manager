import { sql } from "drizzle-orm";
import { check, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

import { lessonReadinessValues } from "../lib/classes/lesson-contracts";
import { studentLevels } from "../lib/students/contracts";
import { user } from "./schema";

export const lesson = sqliteTable("lesson", {
  id: text("id").primaryKey(),
  teacherId: text("teacher_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  title: text("title"),
  level: text("level", { enum: studentLevels }).notNull(),
  readiness: text("readiness", { enum: lessonReadinessValues }).default("draft").notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  markdown: text("markdown"),
}, (table) => [
  check("lesson_level_valid", sql`${table.level} IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')`),
  check("lesson_readiness_valid", sql`${table.readiness} IN ('draft', 'published')`),
]);
