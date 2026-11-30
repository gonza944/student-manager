import assert from "node:assert/strict";
import test from "node:test";

import { ESLint } from "eslint";

const eslint = new ESLint();

async function lintFixture(source: string, filePath = "app/students/hooks/read-query-policy-fixture.ts") {
  const [result] = await eslint.lintText(source, {
    filePath,
  });
  return result.messages.map(({ message }) => message);
}

test("browser reads must use the shared transport for literal and template paths", async () => {
  const messages = await lintFixture(`
    "use client";
    export const loadStudents = () => fetch("/api/reads/students");
    export const load = (name: string) => window.fetch(\`/api/reads/\${name}\`);
  `);

  assert.equal(messages.length, 2);
  for (const message of messages) assert.match(message, /Use readAppData/);
});

test("modules imported by a client entry point follow the read policy", async () => {
  const messages = await lintFixture(`
    import { useQuery } from "@tanstack/react-query";
    export const load = () => fetch("/api/reads/students");
    export const useStudents = () => useQuery({ queryKey: ["students"], retry: false });
  `);

  assert.equal(messages.length, 2);
  assert.match(messages[0], /Use readAppData/);
  assert.match(messages[1], /StudentsQueryProvider/);
});

test("browser query hooks and option factories inherit the provider retry policy", async () => {
  const messages = await lintFixture(`
    "use client";
    import { queryOptions, useInfiniteQuery, useQueries } from "@tanstack/react-query";

    export const options = queryOptions({ queryKey: ["students"], "retry": 4 });
    export function useStudents() {
      return useInfiniteQuery({ queryKey: ["students"], retryDelay: 50 });
    }
    export function useTwoQueries() {
      return useQueries({ queries: [{ queryKey: ["students"], retry: false }] });
    }
  `);

  assert.equal(messages.length, 3);
  for (const message of messages) assert.match(message, /StudentsQueryProvider/);
});

test("the shared query transport, authentication, mutations and server reads pass lint", async () => {
  const client = await lintFixture(`
    "use client";
    import { useMutation, useQuery } from "@tanstack/react-query";
    import { readAppData } from "@/lib/reads/client";
    import { studentListPageSchema } from "@/lib/students/contracts";

    export function useStudents() {
      return useQuery({
        queryKey: ["students"],
        queryFn: ({ signal }) => readAppData("/api/reads/students", {}, studentListPageSchema, signal),
      });
    }
    export function useStudentMutation() {
      return useMutation({ retry: false, mutationFn: () => fetch("/api/students", { method: "POST" }) });
    }
    export const loadSession = () => fetch("/api/auth/get-session");
  `);
  const server = await lintFixture(`
    import { queryOptions } from "@tanstack/react-query";
    export const serverOptions = queryOptions({ queryKey: ["students"], retry: false });
    export const loadStudents = () => fetch("/api/reads/students");
  `, "app/students/page.tsx");

  assert.deepEqual(client, []);
  assert.deepEqual(server, []);
});
