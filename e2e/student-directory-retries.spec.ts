import { expect, test } from "@playwright/test";

import type { StudentListPage } from "../lib/students/contracts";

const firstPage: StudentListPage = {
  currency: "USD",
  preplyCommissionBps: 0,
  directCommissionBps: 485,
  totalStudents: 2,
  nextCursor: {
    sort: "name",
    normalizedName: "first student",
    isActive: true,
    id: "first-student",
  },
  students: [{
    id: "first-student",
    name: "First student",
    level: "A1",
    source: "private",
    isActive: true,
    avatarKey: "avatar-01",
    themeColor: "mint",
    rates: { grossMinor: 1000, platformFeeMinor: 49, netMinor: 951 },
  }],
};

const unavailable = {
  status: 503,
  contentType: "text/html",
  body: "<h1>Worker exceeded resource limits</h1>",
};

test("a student read recovers from 503 and pagination stops after three failures", async ({ page }) => {
  test.setTimeout(45_000);
  await page.setExtraHTTPHeaders({ "x-forwarded-for": "198.51.100.43" });
  await page.goto("/signup");
  await page.addStyleTag({ content: ".invisible { visibility: visible !important; }" });
  await page.getByLabel("Name", { exact: true }).fill("Directory retry teacher");
  await page.getByLabel("Email", { exact: true }).fill(`directory-retry-${Date.now()}@example.test`);
  await page.getByLabel("Password", { exact: true }).fill("playwright-test");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/");
  await page.getByRole("link", { name: "Students" }).click();

  let searchAttempts = 0;
  let pageAttempts = 0;
  let pageAvailable = false;
  await page.route("**/api/reads/students", async (route) => {
    const input = route.request().postDataJSON();
    if (input.search === "recovery") {
      searchAttempts++;
      if (searchAttempts === 1) return route.fulfill(unavailable);
      return route.continue();
    }
    if (input.search !== "pagination") return route.continue();
    if (!input.cursor) return route.fulfill({ json: firstPage });

    pageAttempts++;
    return pageAvailable
      ? route.fulfill({ json: { ...firstPage, students: [], nextCursor: null } })
      : route.fulfill(unavailable);
  });

  const search = page.getByRole("searchbox", { name: "Search students" });
  await search.fill("recovery");
  await expect(page.getByText("No students match that search.")).toBeVisible();
  expect(searchAttempts).toBe(2);

  await page.clock.install();
  await search.fill("pagination");
  await expect(page.getByRole("heading", { name: "First student" })).toBeVisible();
  const retry = page.getByRole("button", { name: "Try again", exact: true });
  await expect(retry).toBeEnabled();
  await page.clock.runFor(1_000);
  expect(pageAttempts).toBe(3);

  pageAvailable = true;
  await retry.click();
  await expect(retry).toBeHidden();
  expect(pageAttempts).toBe(4);
});
