import { expect, test } from "@playwright/test";

import type { StudentRateHistoryPage } from "../lib/students/contracts";

test("records rate changes once and keeps histories teacher-scoped", async ({
  page,
}) => {
  test.setTimeout(90_000);
  await page.setExtraHTTPHeaders({ "x-forwarded-for": "198.51.100.42" });
  const suffix = Date.now();
  const studentName = `Rate History ${suffix}`;

  await page.goto("/signup");
  await page.addStyleTag({
    content: ".invisible { visibility: visible !important; }",
  });
  await page.getByLabel("Name").fill("Rate History Teacher");
  await page
    .getByLabel("Email")
    .fill(`rate-history-${suffix}@example.test`);
  await page
    .getByLabel("Password", { exact: true })
    .fill("playwright-test");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/");
  await page.getByRole("button", { name: "Toggle color theme" }).click();
  await expect(page.locator("html")).toHaveClass(/\bdark\b/);

  await page.getByRole("link", { name: "Students" }).click();
  await page.getByRole("link", { name: "Add student" }).click();
  const addDialog = page.getByRole("dialog", { name: "Add a student" });
  await addDialog.getByLabel("Full name").fill(studentName);
  await addDialog.getByLabel("Hourly rate (USD)").fill("20");
  await addDialog
    .getByRole("button", { name: "Add student", exact: true })
    .click();
  await expect(addDialog).toBeHidden();

  await page
    .getByRole("link", { name: `Open profile for ${studentName}` })
    .click();
  const historyCard = page.locator('[data-slot="card"]').filter({
    has: page.getByRole("heading", { name: "Rate history" }),
  });
  const historyTable = historyCard.getByRole("table", {
    name: "Rate history with the current rate first.",
  });
  const rows = historyTable.getByRole("row");

  await expect(historyCard).toBeVisible();
  await expect(historyCard.getByText("Time at current rate")).toHaveCount(0);
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(1)).toHaveClass(/bg-orbit-ink/);
  await expect(rows.nth(1)).toContainText("Direct");
  await expect(rows.nth(1)).toContainText("$20.00");
  await expect(rows.nth(1)).toContainText("$0.97");
  await expect(rows.nth(1)).toContainText("4.85%");
  const studentProfileUrl = (
    await page.getByRole("link", { name: "Edit" }).getAttribute("href")
  )!.replace("/students/edit/", "/students/");

  await page.getByRole("link", { name: "Edit" }).click();
  const editDialog = page.getByRole("dialog", { name: "Edit student" });
  await editDialog
    .getByLabel("Learning goals")
    .fill("An unrelated profile update");
  await editDialog.getByRole("button", { name: "Save changes" }).click();
  await expect(editDialog).toBeHidden();
  await expect(rows).toHaveCount(2);

  await historyCard.getByRole("button", { name: "Edit rate" }).click();
  let rateDialog = page.getByRole("dialog", { name: "Edit rate" });
  const customPeriod = rateDialog.getByLabel("Set when this rate applied");
  await expect(customPeriod).not.toBeChecked();
  await expect(
    rateDialog.getByLabel("Start date", { exact: true }),
  ).toHaveCount(0);
  await expect(
    rateDialog.getByLabel("End date", { exact: true }),
  ).toHaveCount(0);
  await customPeriod.check();
  await expect(
    rateDialog.getByLabel("Start date", { exact: true }),
  ).toBeVisible();
  await expect(
    rateDialog.getByLabel("End date", { exact: true }),
  ).toBeVisible();
  await expect(
    rateDialog.getByRole("button", { name: "Open start date calendar" }),
  ).toBeVisible();
  await expect(
    rateDialog.getByRole("button", { name: "Open end date calendar" }),
  ).toBeVisible();
  await customPeriod.uncheck();
  await expect(
    rateDialog.getByLabel("Start date", { exact: true }),
  ).toHaveCount(0);
  await customPeriod.check();
  await expect(rateDialog.getByLabel("Hourly rate (USD)")).toHaveValue("20");
  await rateDialog.getByRole("radio", { name: "Preply" }).click();

  let nextPageAttempts = 0;
  let nextPageAvailable = false;
  await page.clock.install();
  await page.route("**/api/reads/student-rates", async (route) => {
    if (route.request().postDataJSON().cursor) {
      nextPageAttempts++;
      return nextPageAvailable
        ? route.continue()
        : route.fulfill({ status: 503, contentType: "text/html", body: "Worker exceeded resource limits" });
    }

    const response = await route.fetch();
    const data: StudentRateHistoryPage = await response.json();
    const oldest = data.entries.at(-1)!;
    return route.fulfill({
      response,
      json: {
        ...data,
        nextCursor: { effectiveAt: oldest.effectiveAt, sequence: 1 },
      },
    });
  });

  await rateDialog.getByRole("button", { name: "Save rate" }).click();
  await expect(rateDialog).toBeHidden();
  await expect(rows).toHaveCount(3);
  const retryHistory = historyCard.getByRole("button", { name: "Try again" });
  await expect(retryHistory).toBeEnabled();
  await page.clock.runFor(1_000);
  expect(nextPageAttempts).toBe(3);

  nextPageAvailable = true;
  await retryHistory.click();
  await expect(retryHistory).toBeHidden();
  expect(nextPageAttempts).toBe(4);
  await page.unroute("**/api/reads/student-rates");

  await expect(rows.nth(1)).toContainText("Preply");
  await expect(rows.nth(1)).toContainText("$3.60");
  await expect(rows.nth(1)).toContainText("18%");
  await expect(rows.nth(1)).toContainText("-$2.63");
  await expect(rows.nth(2)).toHaveClass(/bg-paper-strong/);
  await expect(rows.nth(2)).toContainText("Direct");
  await expect(rows.nth(2)).toContainText("$0.97");

  const cardForeground = await historyCard.evaluate(
    (card) => getComputedStyle(card).color,
  );
  const historicalRow = rows.nth(2);
  await expect(historicalRow.getByText("$20.00", { exact: true })).toHaveCSS(
    "color",
    cardForeground,
  );
  await expect(
    historicalRow.getByRole("button", { name: /Delete rate starting/ }),
  ).toHaveCSS("color", cardForeground);

  await historyCard.getByRole("button", { name: "Edit rate" }).click();
  rateDialog = page.getByRole("dialog", { name: "Edit rate" });
  await rateDialog.getByLabel("Hourly rate (USD)").fill("30");
  await rateDialog.getByRole("button", { name: "Save rate" }).click();
  await expect(rateDialog).toBeHidden();
  await expect(rows).toHaveCount(4);
  await expect(rows.nth(1)).toContainText("+$8.20");
  await expect(
    rows.nth(1).getByRole("button", { name: /Delete rate starting/ }),
  ).toHaveCount(0);
  await expect(
    rows.nth(3).getByRole("button", { name: /Delete rate starting/ }),
  ).toHaveCount(1);

  await rows
    .nth(2)
    .getByRole("button", { name: /Delete rate starting/ })
    .click();
  const deleteDialog = page.getByRole("dialog", {
    name: "Delete this rate?",
  });
  await expect(deleteDialog).toBeVisible();
  let releaseDeleteRequest = () => {};
  const deleteRequestGate = new Promise<void>((resolve) => {
    releaseDeleteRequest = resolve;
  });
  await page.route(`**${studentProfileUrl}`, async (route) => {
    if (route.request().method() === "POST") await deleteRequestGate;
    await route.continue();
  });
  await deleteDialog.getByRole("button", { name: "Delete rate" }).click();
  await expect(deleteDialog).toBeHidden();
  await expect(rows).toHaveCount(3);
  releaseDeleteRequest();
  await expect(page.getByText("Rate deleted.")).toBeVisible();
  await page.unroute(`**${studentProfileUrl}`);
  await expect(rows.nth(1)).toHaveClass(/bg-orbit-ink/);
  await expect(rows.nth(1)).toContainText("Preply");
  await expect(rows.nth(1)).toContainText("$30.00");

  await rows
    .nth(2)
    .getByRole("button", { name: /Delete rate starting/ })
    .click();
  const oldestRateDeleted = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === studentProfileUrl &&
      response.ok(),
  );
  await deleteDialog.getByRole("button", { name: "Delete rate" }).click();
  await oldestRateDeleted;
  await expect(rows).toHaveCount(2);
  await page.reload();
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(1)).toContainText("$30.00");
  await expect(
    rows.nth(1).getByRole("button", { name: /Delete rate starting/ }),
  ).toHaveCount(0);

  await page.getByRole("link", { name: "Back to students" }).click();
  const studentCard = page.getByRole("article").filter({
    has: page.getByRole("heading", { name: studentName }),
  });
  await expect(studentCard).toContainText("Preply");
  await expect(studentCard).toContainText("$30.00");

  await page.goto("/");
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL("/login");
  await page.goto("/signup");
  await page.addStyleTag({
    content: ".invisible { visibility: visible !important; }",
  });
  await page.getByLabel("Name").fill("Other Teacher");
  await page
    .getByLabel("Email")
    .fill(`rate-history-other-${suffix}@example.test`);
  await page
    .getByLabel("Password", { exact: true })
    .fill("playwright-test");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/");

  await page.goto(studentProfileUrl);
  await expect(
    page.getByRole("heading", { name: "Student not found." }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Rate history" })).toHaveCount(
    0,
  );
});
