"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useRef, type ReactNode } from "react";

import { FormCloseContext, type FormCloseGuard } from "@/components/route-form-modal";
import { getClassFormReturnHref } from "@/app/students/classes/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";

export function ClassPage({
  children,
  studentId,
}: {
  children: ReactNode;
  studentId: string;
}) {
  const t = useTranslations("Classes");
  const fromDashboard = useSearchParams().get("from") === "dashboard";
  const closeGuard = useRef<FormCloseGuard | null>(null);
  const registerCloseGuard = useCallback((guard: FormCloseGuard | null) => {
    closeGuard.current = guard;
  }, []);

  return (
    <main className="flex h-dvh flex-col bg-background px-4 py-5 sm:px-6 lg:px-10 lg:py-8">
      <nav aria-label={t("navigation")} className="mx-auto mb-4 flex w-full max-w-4xl shrink-0 flex-wrap gap-2">
        {[
          { href: getClassFormReturnHref(studentId, true), label: t("actions.backToDashboard") },
          ...(!fromDashboard ? [{ href: getClassFormReturnHref(studentId, false), label: t("actions.backToProfile") }] : []),
        ].map(({ href, label }) => (
          <Button key={href} asChild variant="ghost" className="min-h-12 rounded-full">
            <Link
              href={href}
              onNavigate={(event) => {
                if (closeGuard.current) {
                  event.preventDefault();
                  closeGuard.current(href);
                }
              }}
            >
              {label}
            </Link>
          </Button>
        ))}
      </nav>
      <Card className="mx-auto min-h-[37rem] w-full max-w-4xl flex-1 overflow-hidden rounded-3xl bg-paper-strong p-0">
        <FormCloseContext.Provider value={registerCloseGuard}>
          {children}
        </FormCloseContext.Provider>
      </Card>
    </main>
  );
}
