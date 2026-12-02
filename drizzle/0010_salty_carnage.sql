CREATE TABLE `lesson` (
	`id` text PRIMARY KEY NOT NULL,
	`teacher_id` text NOT NULL,
	`title` text,
	`level` text NOT NULL,
	`readiness` text DEFAULT 'draft' NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`teacher_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade,
	CONSTRAINT "lesson_level_valid" CHECK("lesson"."level" IN ('A1', 'A2', 'B1', 'B2', 'C1', 'C2')),
	CONSTRAINT "lesson_readiness_valid" CHECK("lesson"."readiness" IN ('draft', 'published'))
);
--> statement-breakpoint
ALTER TABLE `student_class` ADD COLUMN `lesson_id` text DEFAULT NULL REFERENCES `lesson`(`id`) ON DELETE SET NULL;
--> statement-breakpoint
-- Existing classes start without a lesson.
UPDATE `student_class` SET `lesson_id` = NULL WHERE `lesson_id` IS NULL;
