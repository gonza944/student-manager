import { z } from "zod";

import { studentLevels } from "../students/contracts";

export const lessonReadinessValues = ["draft", "published"] as const;

export const lessonFieldsSchema = z.object({
  title: z.string().max(120).nullable(),
  level: z.enum(studentLevels),
  readiness: z.enum(lessonReadinessValues),
  markdown: z.string().nullable().optional(),
});

export const lessonSummarySchema = lessonFieldsSchema.pick({
  title: true,
  readiness: true,
});

export type LessonFields = z.output<typeof lessonFieldsSchema>;
