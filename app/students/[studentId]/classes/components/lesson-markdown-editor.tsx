"use client";

import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import Markdown from "react-markdown";
import remarkDirective from "remark-directive";
import remarkGfm from "remark-gfm";

import { ToggleGroup, ToggleGroupItem } from "@/components/animate-ui/components/radix/toggle-group";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import { applyLessonFormat, continueLessonList } from "./lesson-markdown-format";
import { renderLessonMedia } from "./lesson-markdown-media";
import { lessonMarkdownStyles } from "./lesson-markdown-styles";
import { LessonMarkdownToolbar } from "./lesson-markdown-toolbar";

const contentId = "lesson-markdown";
const labelId = "lesson-markdown-label";
const previewPlugins = [remarkGfm, remarkDirective, renderLessonMedia];

export function LessonMarkdownEditor({
  value,
  disabled,
  onChange,
}: {
  value: string;
  disabled: boolean;
  onChange: (value: string) => void;
}) {
  const t = useTranslations("Classes.lesson");
  const [view, setView] = useState<"raw" | "preview">("raw");
  const input = useRef<HTMLTextAreaElement>(null);

  return (
    <div className="flex min-h-36 min-w-0 flex-1 flex-col gap-2">
      <Label id={labelId} htmlFor={view === "raw" ? contentId : undefined}>{t("markdown")}</Label>
      <div className="flex min-w-0 shrink-0 items-center justify-between gap-2">
        <LessonMarkdownToolbar
          disabled={disabled || view === "preview"}
          onFormat={(format) => {
            if (!input.current) return;
            const example = format === "audio" || format === "video"
              ? t(`media.${format}`)
              : t("exampleLinkText");
            applyLessonFormat(input.current, format, example);
            onChange(input.current.value);
          }}
        />
        <ToggleGroup
          type="single"
          aria-label={t("markdownView")}
          aria-controls={contentId}
          value={view}
          className="ms-auto grid h-9 shrink-0 grid-cols-2 py-px"
          onValueChange={(next) => {
            if (next === "raw" || next === "preview") setView(next);
          }}
        >
          <ToggleGroupItem value="raw" className="min-h-8 px-2">{t("rawView")}</ToggleGroupItem>
          <ToggleGroupItem value="preview" className="min-h-8 px-2">{t("previewView")}</ToggleGroupItem>
        </ToggleGroup>
      </div>
      {view === "raw" ? (
        <Textarea
          ref={input}
          id={contentId}
          value={value}
          disabled={disabled}
          className="min-h-0 flex-1 field-sizing-fixed resize-none overflow-auto overscroll-contain px-3 py-2 font-mono"
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== "Enter" || event.shiftKey || event.altKey ||
              event.ctrlKey || event.metaKey || event.nativeEvent.isComposing) return;
            if (continueLessonList(event.currentTarget)) {
              event.preventDefault();
              onChange(event.currentTarget.value);
            }
          }}
        />
      ) : (
        <div
          id={contentId}
          role="region"
          aria-label={t("previewView")}
          tabIndex={0}
          className={cn(
            "min-h-0 flex-1 overflow-auto overscroll-contain rounded-lg border border-input px-3 py-2 outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
            lessonMarkdownStyles,
          )}
        >
          <Markdown skipHtml remarkPlugins={previewPlugins} components={{
            a: ({ href, children }) => href ? (
              <a href={href} target="_blank" rel="noreferrer">{children}</a>
            ) : <span>{children}</span>,
          }}>
            {value}
          </Markdown>
        </div>
      )}
    </div>
  );
}
