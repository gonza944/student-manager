"use client";

import {
  ArrowDown01Icon,
  CheckListIcon,
  CodeIcon,
  HeadphonesIcon,
  LeftToRightListBulletIcon,
  LeftToRightListNumberIcon,
  Link01Icon,
  QuoteDownIcon,
  Table01Icon,
  TextBoldIcon,
  TextFontIcon,
  TextItalicIcon,
  Video01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { Toolbar } from "radix-ui";
import { useRef } from "react";

import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { headingLevels, type HeadingLevel, type LessonFormat } from "./lesson-markdown-format";

const formatIcons = [
  { format: "bold", icon: TextBoldIcon },
  { format: "italic", icon: TextItalicIcon },
  { format: "bulletedList", icon: LeftToRightListBulletIcon },
  { format: "numberedList", icon: LeftToRightListNumberIcon },
  { format: "checklist", icon: CheckListIcon },
  { format: "quote", icon: QuoteDownIcon },
  { format: "link", icon: Link01Icon },
  { format: "table", icon: Table01Icon },
  { format: "codeBlock", icon: CodeIcon },
  { format: "audio", icon: HeadphonesIcon },
  { format: "video", icon: Video01Icon },
] as const;

const headingSizes = {
  1: "text-3xl",
  2: "text-2xl",
  3: "text-xl",
  4: "text-lg",
  5: "text-base",
} satisfies Record<HeadingLevel, string>;

export function LessonMarkdownToolbar({
  onFormat,
  disabled,
}: {
  onFormat: (format: LessonFormat) => void;
  disabled: boolean;
}) {
  const t = useTranslations("Classes.lesson.formatting");
  const selectedHeading = useRef<HeadingLevel | null>(null);

  return (
    <TooltipProvider delayDuration={250}>
      <Toolbar.Root aria-label={t("label")} aria-controls="lesson-markdown" className="flex min-w-0 items-center overflow-x-auto p-1">
        <DropdownMenu modal={false}>
          <Tooltip>
            <Toolbar.Button asChild>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <Button type="button" disabled={disabled} variant="ghost" size="sm" aria-label={t("heading")} className="group min-h-9 gap-0.5">
                    <HugeiconsIcon icon={TextFontIcon} className="size-5" aria-hidden="true" />
                    <HugeiconsIcon icon={ArrowDown01Icon} className="size-3 group-data-[state=open]:rotate-180" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
              </TooltipTrigger>
            </Toolbar.Button>
            <TooltipContent sideOffset={6}>{t("heading")}</TooltipContent>
          </Tooltip>
          <DropdownMenuContent
            className="w-max min-w-44 p-2"
            onCloseAutoFocus={(event) => {
              const heading = selectedHeading.current;
              selectedHeading.current = null;
              if (heading === null) return;
              event.preventDefault();
              onFormat(heading);
            }}
          >
            {headingLevels.map((level) => (
              <DropdownMenuItem
                key={level}
                className={`${headingSizes[level]} min-h-9 px-3 py-2 font-bold whitespace-nowrap`}
                onSelect={() => { selectedHeading.current = level; }}
              >
                {t("headingOption", { level })}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <Toolbar.Separator className="mx-1 h-5 shrink-0 border-e" />
        {formatIcons.map(({ format, icon }) => (
          <Tooltip key={format}>
            <Toolbar.Button asChild>
              <TooltipTrigger asChild>
                <Button
                  type="button"
                  disabled={disabled}
                  variant="ghost"
                  size="icon"
                  aria-label={t(format)}
                  onClick={() => onFormat(format)}
                >
                  <HugeiconsIcon icon={icon} className="size-5" aria-hidden="true" />
                </Button>
              </TooltipTrigger>
            </Toolbar.Button>
            <TooltipContent sideOffset={6}>{t(format)}</TooltipContent>
          </Tooltip>
        ))}
      </Toolbar.Root>
    </TooltipProvider>
  );
}
