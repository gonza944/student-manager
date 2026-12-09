import { expect, test, type Page } from "@playwright/test";

import { selectClassTime } from "./helpers/class-scheduler";

async function createStudent(page: Page, signupIp: string) {
  const name = `Lesson student ${Date.now()}`;
  await page.setExtraHTTPHeaders({ "x-forwarded-for": signupIp });
  await page.goto("/signup");
  await page.addStyleTag({ content: ".invisible { visibility: visible !important; }" });
  await page.getByLabel("Name", { exact: true }).fill(name);
  await page.getByLabel("Email", { exact: true }).fill(`lessons-${Date.now()}@example.test`);
  await page.getByLabel("Password", { exact: true }).fill("playwright-test");
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL("/");
  await page.goto("/students/add");
  await page.getByLabel("Full name").fill(name);
  await page.getByLabel("Hourly rate (USD)").fill("50");
  await page.getByRole("button", { name: "Level: A1", exact: true }).click();
  await page.getByRole("menuitemradio", { name: "B1", exact: true }).click();
  await page.getByRole("button", { name: "Add student", exact: true }).click();
  await expect(page).toHaveURL("/students");
  await page.getByRole("article").filter({
    has: page.getByRole("heading", { name, exact: true }),
  }).getByRole("link").click();
  await expect(page).toHaveURL(/\/students\/[^/]+$/);
  return new URL(page.url()).pathname;
}

async function openLesson(page: Page) {
  await page.getByRole("button", { name: "Add lesson", exact: true }).press("Enter");
  await expect(page.getByLabel("Lesson title (optional)")).toBeFocused();
  await expect(page.getByRole("button", { name: "Lesson level: B1", exact: true })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Draft", exact: true })).toBeChecked();
}

test("loads lesson details on edit and saves lesson-only changes after refresh", async ({ page }) => {
  test.setTimeout(120_000);
  const profile = await createStudent(page, "198.51.100.44");
  let lessonReads = 0;
  const writes = { class: 0, lesson: 0 };
  page.on("request", (request) => {
    const path = new URL(request.url()).pathname;
    if (path === "/api/reads/class-lesson") ++lessonReads;
    if (request.method() !== "POST" || !request.headers()["next-action"]) return;
    if (request.postData()?.includes('"scheduledAt"')) ++writes.class;
    if (request.postData()?.includes('"readiness"')) ++writes.lesson;
  });

  await page.getByRole("link", { name: "Schedule class" }).click();
  const add = page.getByRole("dialog", { name: "Schedule class" });
  await selectClassTime(page, add, "11:00 AM");
  await add.getByRole("button", { name: "Save class" }).click();
  await expect(page).toHaveURL(profile);
  const classCard = page.getByRole("button", { name: /60 minutes.*Scheduled/ });
  await expect(classCard).toBeVisible();
  expect(lessonReads).toBe(0);

  await classCard.click();
  await page.getByRole("menuitem", { name: "Edit class" }).click();
  await openLesson(page);
  expect(lessonReads).toBeGreaterThan(0);
  const title = page.getByLabel("Lesson title (optional)");
  await title.fill("Planning a trip");
  await page.getByRole("button", { name: "Lesson level: B1" }).click();
  await page.getByRole("menuitemradio", { name: "C2", exact: true }).click();
  await page.getByRole("radio", { name: "Published", exact: true }).click();
  const markdown = page.getByLabel("Lesson content");
  const body = "## ¡Hola!\n\n- Travel vocabulary";
  await markdown.fill(body);
  const availabilityLoaded = page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/api/reads/class-availability" && response.ok(),
  );
  await page.reload();
  await availabilityLoaded;
  await expect(title).toHaveValue("Planning a trip");
  await expect(markdown).toHaveValue(body);
  await expect(page.getByRole("button", { name: "Lesson level: C2" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Published", exact: true })).toBeChecked();
  await expect(page.getByText("Unsaved lesson changes")).toHaveCount(0);

  await page.getByRole("button", { name: "Schedule", exact: true }).click();
  await expect(page.getByRole("slider", { name: "Adjust class start time" })).toBeInViewport();

  await page.getByRole("button", { name: "Save class" }).click();
  await expect(page).toHaveURL(profile);
  await expect(classCard).toContainText("Planning a trip");
  await expect(page.getByText("B1", { exact: true }).first()).toBeAttached();
  expect(writes).toEqual({ class: 1, lesson: 1 });
  expect(await page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith("lesson-draft:")))).toEqual([]);

  await classCard.click();
  await page.getByRole("menuitem", { name: "Edit class" }).click();
  await page.getByRole("button", { name: "Lesson", exact: true }).click();
  await expect(page.getByRole("button", { name: "Lesson level: C2" })).toBeVisible();
  await expect(title).toHaveValue("Planning a trip");
  await expect(markdown).toHaveValue(body);
  await title.fill("Planning a trip");
  await title.pressSequentially(" abroad");
  await expect(title).toHaveValue("Planning a trip abroad");
  await title.fill("");
  await page.getByRole("button", { name: "Schedule", exact: true }).click();
  await page.getByLabel("Charge (USD)").fill("");
  await page.getByRole("button", { name: "Save class" }).click();
  await expect(page.getByText("Lesson saved.")).toBeVisible();
  await expect(page.locator("#class-form-error")).toBeVisible();
  expect(writes).toEqual({ class: 1, lesson: 2 });

  await page.getByLabel("Charge (USD)").fill("55");
  await page.getByRole("button", { name: "Save class" }).click();
  await expect(page).toHaveURL(profile);
  expect(writes).toEqual({ class: 2, lesson: 2 });
  await expect(classCard).not.toContainText("Planning a trip");
  await expect(classCard).toContainText("Lesson ready");

  await classCard.click();
  await page.getByRole("menuitem", { name: "Edit class" }).click();
  await page.getByRole("button", { name: "Lesson", exact: true }).click();
  await title.fill("Draft outline");
  await page.getByRole("radio", { name: "Draft", exact: true }).click();
  await page.getByRole("button", { name: "Save class" }).click();
  await expect(page).toHaveURL(profile);
  await expect(classCard).toContainText("Draft outline");
  await expect(classCard).not.toContainText("Lesson ready");
  expect(writes).toEqual({ class: 2, lesson: 3 });

  await classCard.click();
  await page.getByRole("menuitem", { name: "Edit class" }).click();
  await page.getByRole("button", { name: "Lesson", exact: true }).click();
  await expect(title).toHaveValue("Draft outline");
  await title.fill("Discard this draft");
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await page.getByRole("button", { name: "Discard changes" }).click();
  await expect(page).toHaveURL(profile);
  expect(await page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith("lesson-draft:")))).toEqual([]);
  expect(writes).toEqual({ class: 2, lesson: 3 });
});

test("recovers a failed first lesson save without creating a second class", async ({ page }) => {
  test.setTimeout(120_000);
  const profile = await createStudent(page, "198.51.100.45");
  await page.getByRole("link", { name: "Schedule class" }).click();
  const add = page.getByRole("dialog", { name: "Schedule class" });
  await selectClassTime(page, add, "11:00 AM");
  await openLesson(page);
  await page.getByLabel("Lesson title (optional)").fill("Retry lesson");

  let classWrites = 0;
  let failedWrites = 0;
  page.on("request", (request) => {
    if (request.method() === "POST" &&
      request.headers()["next-action"] &&
      request.postData()?.includes('"scheduledAt"')) ++classWrites;
  });
  await page.route("**/classes/add", (route) => {
    const request = route.request();
    if (request.method() === "POST" && request.postData()?.includes('"readiness"')) {
      ++failedWrites;
      return route.abort();
    }
    return route.continue();
  });
  await add.getByRole("button", { name: "Save class" }).click();
  await expect(page).toHaveURL(/\/classes\/[^/]+\/edit$/);
  expect(failedWrites).toBe(1);
  await expect(page.getByRole("alert").filter({ hasText: "Could not save the lesson." })).toBeVisible();

  await page.reload();
  await expect(page.getByLabel("Lesson title (optional)")).toHaveValue("Retry lesson");
  await page.getByRole("button", { name: "Save class" }).click();
  await expect(page).toHaveURL(profile);
  const classes = page.getByRole("list", { name: "Class timeline" }).getByRole("button");
  await expect(classes).toHaveCount(1);
  await expect(classes.first()).not.toContainText(/Retry lesson|Lesson ready/);
  await classes.first().click();
  await page.getByRole("menuitem", { name: "Edit class" }).click();
  await page.getByRole("button", { name: "Lesson", exact: true }).click();
  await expect(page.getByLabel("Lesson title (optional)")).toHaveValue("Retry lesson");
  expect(classWrites).toBe(1);
});

for (const storageFailure of ["class key only", "all writes"] as const) {
  test(`opens the saved class after refresh with session storage rejecting ${storageFailure}`, async ({ page }) => {
    test.setTimeout(120_000);
    const profile = await createStudent(
      page,
      storageFailure === "class key only" ? "198.51.100.46" : "198.51.100.47",
    );
    await page.getByRole("link", { name: "Schedule class" }).click();
    const add = page.getByRole("dialog", { name: "Schedule class" });
    await selectClassTime(page, add, "11:00 AM");
    await openLesson(page);
    const title = page.getByLabel("Lesson title (optional)");
    await title.fill("Keep editing this draft");
    await page.evaluate((storageFailure) => {
      const setItem = Storage.prototype.setItem;
      Storage.prototype.setItem = function (key, value) {
        if (key.startsWith("lesson-draft:") &&
          (storageFailure === "all writes" || !key.endsWith(":new"))) {
          throw new DOMException("Test quota", "QuotaExceededError");
        }
        return setItem.call(this, key, value);
      };
    }, storageFailure);
    await page.route("**/classes/add", (route) => {
      if (route.request().postData()?.includes('"readiness"')) return route.abort();
      return route.continue();
    });
    await add.getByRole("button", { name: "Save class" }).click();
    await expect(page).toHaveURL(/\/classes\/[^/]+\/edit$/);
    await expect(title).toHaveValue("Keep editing this draft");
    await page.unroute("**/classes/add");
    if (storageFailure === "all writes") {
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(page.locator('[data-slot="dialog-content"]').getByLabel("Lesson title (optional)")).toHaveValue("Keep editing this draft");
      await expect(page.getByRole("alert").filter({ hasText: "Save before refreshing or leaving." })).toBeVisible();
      expect(await page.evaluate(() => !window.dispatchEvent(
        new Event("beforeunload", { cancelable: true }),
      ))).toBe(true);
      page.once("dialog", (dialog) => void dialog.accept());
    } else {
      const savedEditPath = new URL(page.url()).pathname;
      await page.goto(profile);
      await page.getByRole("link", { name: "Schedule class" }).click();
      await openLesson(page);
      await title.fill("Another class draft");
      await page.evaluate(() => {
        const setItem = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
          if (key.startsWith("lesson-draft:")) throw new DOMException("Test quota", "QuotaExceededError");
          return setItem.call(this, key, value);
        };
      });
      await page.getByRole("button", { name: "Cancel", exact: true }).click();
      await page.getByRole("button", { name: "Discard changes" }).click();
      await expect(page).toHaveURL(profile);
      await page.getByRole("link", { name: "Schedule class" }).click();
      await expect(page.getByRole("button", { name: "Add lesson", exact: true })).toBeVisible();
      await page.goto(savedEditPath);
      await expect(title).toHaveValue("Keep editing this draft");
    }

    await page.reload();
    await expect(page).toHaveURL(/\/classes\/[^/]+\/edit$/);
    if (storageFailure === "all writes") {
      await openLesson(page);
      await title.fill("Keep editing this draft");
    } else {
      await expect(title).toHaveValue("Keep editing this draft");
      await expect(page.getByRole("button", { name: "Save class" })).toBeEnabled();
    }
    await page.getByRole("button", { name: "Save class" }).click();
    await expect(page).toHaveURL(profile);
    const classes = page.getByRole("list", { name: "Class timeline" }).getByRole("button");
    await expect(classes).toHaveCount(1);
    await expect(classes.first()).toContainText("Keep editing this draft");
    await expect(classes.first()).not.toContainText("Lesson ready");
    await classes.first().click();
    await page.getByRole("menuitem", { name: "Edit class" }).click();
    await page.getByRole("button", { name: "Lesson", exact: true }).click();
    await expect(title).toHaveValue("Keep editing this draft");
    expect(await page.evaluate(() => Object.keys(sessionStorage).filter((key) => key.startsWith("lesson-draft:")))).toEqual([]);
  });
}
