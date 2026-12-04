"use client";

import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

const itemClassName = "flex min-h-14 basis-14 shrink-0 flex-col transition-[flex-grow] duration-200 ease-out motion-reduce:transition-none data-[state=open]:grow [&>h3]:h-14 [&>h3]:shrink-0";
const contentClassName = "min-h-0 flex-1 data-[state=closed]:hidden";

export function ClassFormSections({
  expanded,
  onExpandedChange,
  schedule,
  lesson,
}: {
  expanded: string;
  onExpandedChange: (value: string) => void;
  schedule: ReactNode;
  lesson?: ReactNode;
}) {
  const t = useTranslations("Classes");
  return (
    <Accordion
      type="single"
      collapsible
      value={expanded}
      onValueChange={onExpandedChange}
      className="flex min-h-0 flex-1 flex-col overflow-hidden pe-1"
    >
      <AccordionItem value="schedule" className={itemClassName}>
        <AccordionTrigger>{t("sections.schedule")}</AccordionTrigger>
        <AccordionContent
          forceMount
          rootClassName={contentClassName}
          className="flex h-full min-h-0 flex-col overflow-y-auto"
        >
          <div className="flex min-h-0 flex-1 flex-col gap-4">{schedule}</div>
        </AccordionContent>
      </AccordionItem>
      {lesson ? (
        <AccordionItem value="lesson" className={itemClassName}>
          <AccordionTrigger>{t("lesson.heading")}</AccordionTrigger>
          <AccordionContent
            forceMount
            rootClassName={contentClassName}
            className="h-full min-h-0 overflow-y-auto"
          >
            {lesson}
          </AccordionContent>
        </AccordionItem>
      ) : null}
    </Accordion>
  );
}
