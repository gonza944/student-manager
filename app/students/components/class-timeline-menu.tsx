import { HugeiconsIcon, type IconSvgElement } from "@hugeicons/react";
import Link from "next/link";
import type { ReactNode } from "react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export type ClassTimelineMenuItem = {
  id: string;
  label: string;
  icon: IconSvgElement;
  variant?: "destructive";
} & (
  | { href: string; onSelect?: never }
  | { href?: never; onSelect: (event: Event) => void }
);

export function ClassTimelineMenu({
  summary,
  lessonTitle,
  disabled,
  items,
}: {
  summary: ReactNode;
  lessonTitle: string | null;
  disabled: boolean;
  items: readonly ClassTimelineMenuItem[];
}) {
  const trigger = (
    <DropdownMenuTrigger
      disabled={disabled}
      className="group/class-entry relative flex w-full flex-col items-center rounded-xl p-3 text-center transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:hover:bg-secondary dark:hover:text-secondary-foreground"
    >
      {summary}
    </DropdownMenuTrigger>
  );

  return (
    <DropdownMenu>
      {lessonTitle ? (
        <Tooltip>
          <TooltipTrigger asChild>{trigger}</TooltipTrigger>
          <TooltipContent align="start" sideOffset={6} className="wrap-anywhere px-4 shadow-md ring-1 ring-current/20">
            {lessonTitle}
          </TooltipContent>
        </Tooltip>
      ) : trigger}
      <DropdownMenuContent align="start" className="w-48 p-2">
        {items.map(({ id, label, icon, variant, href, onSelect }) => {
          const content = (
            <>
              <HugeiconsIcon icon={icon} strokeWidth={2} aria-hidden="true" />
              {label}
            </>
          );

          return (
            <DropdownMenuItem
              key={id}
              asChild={href !== undefined}
              className="py-2"
              onSelect={onSelect}
              variant={variant}
            >
              {href === undefined ? content : (
                <Link href={href} prefetch={id === "edit" ? false : undefined}>{content}</Link>
              )}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
