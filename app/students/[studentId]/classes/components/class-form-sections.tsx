"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

export function ClassFormSections({
  schedule,
  lesson,
}: {
  schedule: ReactNode;
  lesson?: ReactNode;
}) {
  const t = useTranslations("Classes");
  const [expanded, setExpanded] = useState(["schedule", "lesson"]);
  return (
    <Accordion
      type="multiple"
      value={expanded}
      onValueChange={setExpanded}
      className="flex min-h-0 flex-1 flex-col overflow-hidden pe-1"
    >
      <AccordionItem
        value="schedule"
        className="flex min-h-14 basis-14 grow-0 shrink-0 flex-col transition-[flex-grow] duration-200 ease-out motion-reduce:transition-none data-[state=open]:grow-[2] [&>h3]:h-14 [&>h3]:shrink-0"
      >
        <AccordionTrigger>{t("sections.schedule")}</AccordionTrigger>
        <AccordionContent
          forceMount
          inert={!expanded.includes("schedule")}
          aria-hidden={!expanded.includes("schedule")}
          rootClassName="min-h-0 flex-1"
          className="flex h-full min-h-0 flex-col overflow-y-auto"
        >
          <div className="flex min-h-0 flex-1 flex-col gap-4">{schedule}</div>
        </AccordionContent>
      </AccordionItem>
      {lesson ? (
        <AccordionItem
          value="lesson"
          className="flex min-h-14 basis-14 grow-0 shrink-0 flex-col data-[state=open]:grow-[2] [&>h3]:shrink-0"
        >
          <AccordionTrigger>{t("lesson.heading")}</AccordionTrigger>
          <AccordionContent
            forceMount
            inert={!expanded.includes("lesson")}
            aria-hidden={!expanded.includes("lesson")}
            rootClassName="min-h-0 flex-1"
            className="h-full min-h-0 overflow-y-auto"
          >
            {lesson}
          </AccordionContent>
        </AccordionItem>
      ) : null}
    </Accordion>
  );
}
