import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import test from "node:test";

import { QueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { appReadRetryOptions, readAppData } from "../../lib/reads/client";
import { createReadRoute } from "../../lib/reads/route";

const readResultSchema = z.object({ count: z.number() });

test("an HTML 503 starts up to two retries at 300 ms and 600 ms", async (t) => {
  t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: 0 });
  const requestTimes: number[] = [];
  t.mock.method(globalThis, "fetch", async () => {
    requestTimes.push(Date.now());
    return requestTimes.length === 3
      ? Response.json({ count: 5 })
      : new Response("<h1>Worker exceeded resource limits</h1>", {
          status: 503,
        });
  });

  const queryClient = new QueryClient({
    defaultOptions: { queries: appReadRetryOptions },
  });
  const read = queryClient.fetchQuery({
    queryKey: ["directory"],
    queryFn: ({ signal }) =>
      readAppData("/api/reads/students", {}, readResultSchema, signal),
  });

  await setImmediate();
  t.mock.timers.tick(299);
  assert.deepEqual(requestTimes, [0]);
  t.mock.timers.tick(1);
  await setImmediate();
  assert.deepEqual(requestTimes, [0, 300]);
  t.mock.timers.tick(599);
  assert.deepEqual(requestTimes, [0, 300]);
  t.mock.timers.tick(1);
  assert.deepEqual(await read, { count: 5 });
  assert.deepEqual(requestTimes, [0, 300, 900]);
});

test("terminal responses and cancellation stop after the first request", async (t) => {
  let status = 401;
  const request = t.mock.method(
    globalThis,
    "fetch",
    async (_url: RequestInfo | URL, init?: RequestInit) => {
      init?.signal?.throwIfAborted();
      return status === 200
        ? Response.json({ count: "unexpected" })
        : new Response(null, { status });
    },
  );
  const queryClient = new QueryClient({
    defaultOptions: { queries: { ...appReadRetryOptions, retryDelay: 0 } },
  });
  for (const code of [401, 403, 404, 500, 200]) {
    status = code;
    await assert.rejects(
      queryClient.fetchQuery({
        queryKey: ["directory", code],
        queryFn: ({ signal }) =>
          readAppData("/api/reads/students", {}, readResultSchema, signal),
      }),
    );
  }
  const abort = new AbortController();
  abort.abort();
  await assert.rejects(
    queryClient.fetchQuery({
      queryKey: ["directory", "cancelled"],
      queryFn: () =>
        readAppData("/api/reads/students", {}, readResultSchema, abort.signal),
    }),
    { name: "AbortError" },
  );
  assert.equal(request.mock.callCount(), 6);
});

test("the read route maps action results and keeps private data out of caches", async () => {
  const read = createReadRoute(async (input) =>
    input === "authorized"
      ? { ok: true, data: { count: 5 } }
      : { ok: false, error: "forbidden" },
  );
  const cases = [
    ['"authorized"', 200],
    ['"other"', 403],
    ["{", 400],
  ] as const;
  for (const [body, status] of cases) {
    const response = await read(
      new Request("https://example.test/api/reads/students", {
        method: "POST",
        body,
      }),
    );
    assert.equal(response.status, status);
    assert.equal(response.headers.get("Cache-Control"), "private, no-store");
    if (status === 200) assert.deepEqual(await response.json(), { count: 5 });
  }
});

test("the read route reports documented temporary D1 errors without database details", async () => {
  const read = createReadRoute(async () => {
    throw new Error("Query failed", {
      cause: new Error("D1_ERROR: Network connection lost."),
    });
  });
  const response = await read(
    new Request("https://example.test/api/reads/students", {
      method: "POST",
      body: "{}",
    }),
  );
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: "temporarilyUnavailable" });
});
