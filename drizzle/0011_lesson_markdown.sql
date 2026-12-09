ALTER TABLE lesson ADD COLUMN markdown text;
--> statement-breakpoint
-- Existing lessons have no Markdown content.
UPDATE lesson SET markdown = NULL WHERE markdown IS NULL;
