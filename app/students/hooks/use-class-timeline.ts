"use client";

import { useInfiniteQuery } from "@tanstack/react-query";
import {
  studentClassPageSchema,
  type ClassCursor,
  type StudentClassTimeline,
} from "@/lib/classes/contracts";
import { readAppData } from "@/lib/reads/client";

type PageParam = { direction: "earlier" | "later"; cursor: ClassCursor } | null;

export function useClassTimeline(
  studentId: string | undefined,
  initialData: StudentClassTimeline,
  version: string,
) {
  const initialPage = {
    classes: [...initialData.past, ...initialData.future],
    earlier: initialData.earlierCursor,
    later: initialData.laterCursor,
  };
  const query = useInfiniteQuery({
    queryKey: ["student-class-pages", studentId, version],
    initialPageParam: null as PageParam,
    initialData: { pages: [initialPage], pageParams: [null] },
    staleTime: Infinity,
    gcTime: 0,
    queryFn: async ({ pageParam, signal }) => {
      if (!pageParam) return initialPage;
      const page = await readAppData(
        "/api/reads/class-pages",
        { studentId, ...pageParam },
        studentClassPageSchema,
        signal,
      );
      return {
        classes: page.classes,
        earlier: pageParam.direction === "earlier" ? page.nextCursor : null,
        later: pageParam.direction === "later" ? page.nextCursor : null,
      };
    },
    getPreviousPageParam: (page): PageParam | undefined =>
      page.earlier ? { direction: "earlier", cursor: page.earlier } : undefined,
    getNextPageParam: (page): PageParam | undefined =>
      page.later ? { direction: "later", cursor: page.later } : undefined,
  });
  const classes = [
    ...new Map(
      query.data.pages
        .flatMap((page) => page.classes)
        .map((item) => [item.id, item]),
    ).values(),
  ];
  return { ...query, classes };
}
