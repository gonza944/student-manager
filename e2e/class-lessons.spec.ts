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
  await expect(page.getByLabel("Lesson title")).toBeFocused();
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
  const title = page.getByLabel("Lesson title");
  await title.fill("Planning a trip");
  await page.getByRole("button", { name: "Lesson level: B1" }).click();
  await page.getByRole("menuitemradio", { name: "C2", exact: true }).click();
  await page.getByRole("radio", { name: "Published", exact: true }).click();
  const raw = page.getByRole("textbox", { name: "Lesson content", exact: true });
  const rawToggle = page.getByRole("radio", { name: "Raw", exact: true });
  const previewToggle = page.getByRole("radio", { name: "Preview", exact: true });
  const preview = page.getByRole("region", { name: "Preview", exact: true });
  const toolbar = page.getByRole("toolbar", { name: "Formatting" });
  await expect(rawToggle).toBeChecked();
  expect((await rawToggle.boundingBox())!.width).toBeCloseTo((await previewToggle.boundingBox())!.width, 0);
  await expect(raw).toHaveCSS("border-top-width", "1px");

  const heading = toolbar.getByRole("button", { name: "Heading", exact: true });
  const bold = toolbar.getByRole("button", { name: "Bold", exact: true });
  await heading.focus();
  await heading.press("ArrowRight");
  await expect(bold).toBeFocused();
  await bold.hover();
  await expect(page.getByRole("tooltip")).toHaveText("Bold");
  await raw.fill("¡Hola!");
  await heading.click();
  await page.getByRole("menuitem", { name: "Title 5", exact: true }).click();
  await expect(raw).toHaveValue("##### ¡Hola!");

  await raw.fill("Practice");
  await toolbar.getByRole("button", { name: "Checklist", exact: true }).click();
  await expect(raw).toHaveValue("- [ ] Practice");
  await raw.press("Enter");
  await expect(raw).toHaveValue("- [ ] Practice\n- [ ] ");

  for (const [button, expected] of [
    ["Blockquote", "> "],
    ["Code block", "```\n\n```"],
    ["Table", "|   |   |\n| --- | --- |\n|   |   |"],
    ["Link", "[Example link text](https://example.com)"],
  ]) {
    await raw.fill("");
    await toolbar.getByRole("button", { name: button, exact: true }).click();
    await expect(raw).toHaveValue(expected);
  }
  const selectedUrl = await raw.evaluate((element: HTMLTextAreaElement) =>
    element.value.slice(element.selectionStart, element.selectionEnd),
  );
  expect(selectedUrl).toBe("https://example.com");

  await raw.fill("Keep this paragraph");
  await raw.selectText();
  await toolbar.getByRole("button", { name: "Table", exact: true }).click();
  await expect(raw).toHaveValue("Keep this paragraph\n\n|   |   |\n| --- | --- |\n|   |   |");

  for (const [button, styled] of [["Bold", "**Travel**"], ["Italic", "*Travel*"]]) {
    await raw.fill(" Travel ");
    await raw.selectText();
    await toolbar.getByRole("button", { name: button, exact: true }).click();
    await expect(raw).toHaveValue(` ${styled} `);
  }

  const fencedCode = "```txt\n- literal\n```";
  await raw.fill(fencedCode);
  await raw.evaluate((input: HTMLTextAreaElement) => {
    const endOfCodeLine = input.value.lastIndexOf("\n");
    input.setSelectionRange(endOfCodeLine, endOfCodeLine);
  });
  await raw.press("Enter");
  await expect(raw).toHaveValue("```txt\n- literal\n\n```");

  await raw.fill("> 1. First");
  await raw.press("Enter");
  await expect(raw).toHaveValue("> 1. First\n> 2. ");

  const longLesson = Array.from({ length: 80 }, (_, index) => `Paragraph ${index + 1}`).join("\n\n");
  await raw.fill(longLesson);
  await previewToggle.click();
  await expect(preview.getByText("Paragraph 80", { exact: true })).toBeAttached();
  const toolbarBefore = await toolbar.boundingBox();
  const innerScroll = await preview.evaluate((element) => {
    element.scrollTop = element.scrollHeight;
    return element.scrollTop;
  });
  expect(innerScroll).toBeGreaterThan(0);
  expect((await toolbar.boundingBox())?.y).toBe(toolbarBefore?.y);
  await rawToggle.click();
  await expect(raw).toHaveValue(longLesson);

  const desktopViewport = page.viewportSize()!;
  await page.setViewportSize({ width: 390, height: 844 });
  const toolbarTop = (await toolbar.boundingBox())!.y;
  const toggleTop = (await rawToggle.boundingBox())!.y;
  expect((await title.boundingBox())!.height).toBe(40);
  expect((await page.getByRole("button", { name: "Lesson level: C2" }).boundingBox())!.height).toBe(40);
  expect((await page.getByRole("radio", { name: "Published", exact: true }).boundingBox())!.height).toBeLessThan(40);
  const levelArrow = page.getByRole("button", { name: "Lesson level: C2" }).locator("span").first();
  await expect(levelArrow).toHaveCSS("width", "28px");
  expect(Math.abs(toolbarTop - toggleTop)).toBeLessThan(8);
  await heading.click();
  const largestHeading = page.getByRole("menuitem", { name: "Title 1", exact: true });
  await expect(largestHeading).toHaveCSS("white-space", "nowrap");
  await largestHeading.press("Escape");
  await page.setViewportSize(desktopViewport);

  const body = [
    "##### ¡Hola!", "- **Travel vocabulary**", "- [x] Practice",
    "> A short quote", "```js\nconst x = 1;\n```", "| Word | Meaning |\n| --- | --- |\n| Hola | Hello |",
    "[Study guide][guide]", "[guide]: https://example.com/guide",
  ].join("\n\n");
  await raw.fill(body);
  const audioUrl = "https://example.com/dialogue.mp3?a=1&b=2";
  await toolbar.getByRole("button", { name: "Add audio", exact: true }).click();
  await expect(raw).toHaveValue(body + '\n\n::audio[Audio]{src="https://example.com/audio.mp3"}\n');
  await expect(raw).toBeFocused();
  await page.keyboard.insertText(audioUrl);
  const sourceWithAudio = body + `\n\n::audio[Audio]{src="${audioUrl}"}\n`;
  await expect(raw).toHaveValue(sourceWithAudio);

  await raw.press("ControlOrMeta+End");
  const videoUrl = "https://youtu.be/example";
  await toolbar.getByRole("button", { name: "Add video", exact: true }).click();
  await expect(raw).toHaveValue(sourceWithAudio + '\n::video[Video]{src="https://example.com/video.mp4"}\n');
  await expect(raw).toBeFocused();
  await page.keyboard.insertText(videoUrl);
  const sourceWithMedia = sourceWithAudio + `\n::video[Video]{src="${videoUrl}"}\n`;
  await expect(raw).toHaveValue(sourceWithMedia);
  await previewToggle.click();
  await expect(preview.getByRole("link", { name: "Audio", exact: true })).toHaveAttribute("href", audioUrl);
  await expect(preview.getByRole("link", { name: "Video", exact: true })).toHaveAttribute("href", videoUrl);
  await expect(preview).toHaveCSS("border-top-width", "1px");
  const renderedHeading = preview.getByRole("heading", { level: 5, name: "¡Hola!" });
  await renderedHeading.click();
  await expect(renderedHeading).toBeVisible();
  await expect(previewToggle).toBeChecked();
  await expect(raw).toHaveCount(0);
  await expect(preview.getByRole("table")).toBeVisible();
  await expect(preview.locator("blockquote")).toHaveText("A short quote");
  await expect(preview.locator("pre code")).toHaveText("const x = 1;");
  await expect(preview.getByRole("checkbox")).toBeChecked();
  await expect(preview.getByRole("link", { name: "Study guide" })).toHaveAttribute("href", "https://example.com/guide");
  await rawToggle.click();
  await expect(raw).toHaveValue(sourceWithMedia);
  const availabilityLoaded = page.waitForResponse((response) =>
    new URL(response.url()).pathname === "/api/reads/class-availability" && response.ok(),
  );
  await page.reload();
  await availabilityLoaded;
  await expect(title).toHaveValue("Planning a trip");
  await expect(raw).toHaveValue(sourceWithMedia);
  const saveBox = await page.getByRole("button", { name: "Save class" }).boundingBox();
  expect(saveBox!.y + saveBox!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await page.setViewportSize({ width: 844, height: 390 });
  await page.getByRole("button", { name: "Schedule", exact: true }).click();
  await page.getByRole("button", { name: "Lesson", exact: true }).click();
  await raw.scrollIntoViewIfNeeded();
  await expect(raw).toBeInViewport();
  await expect.poll(async () => (await raw.boundingBox())?.height ?? 0).toBeGreaterThan(100);
  await page.setViewportSize(desktopViewport);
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
  await expect(raw).toHaveValue(sourceWithMedia);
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
  await page.getByLabel("Lesson title").fill("Retry lesson");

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
  await expect(page.getByLabel("Lesson title")).toHaveValue("Retry lesson");
  await page.getByRole("button", { name: "Save class" }).click();
  await expect(page).toHaveURL(profile);
  const classes = page.getByRole("list", { name: "Class timeline" }).getByRole("button");
  await expect(classes).toHaveCount(1);
  await expect(classes.first()).not.toContainText(/Retry lesson|Lesson ready/);
  await classes.first().click();
  await page.getByRole("menuitem", { name: "Edit class" }).click();
  await page.getByRole("button", { name: "Lesson", exact: true }).click();
  await expect(page.getByLabel("Lesson title")).toHaveValue("Retry lesson");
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
    const title = page.getByLabel("Lesson title");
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
      await expect(page.locator('[data-slot="dialog-content"]').getByLabel("Lesson title")).toHaveValue("Keep editing this draft");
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
