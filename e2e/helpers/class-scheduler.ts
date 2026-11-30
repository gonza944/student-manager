import { expect, type Locator, type Page } from "@playwright/test";

export async function selectClassTime(page: Page, form: Locator, time: string) {
  const label = form.getByText(time, { exact: true });
  const track = form.locator('[data-slot="class-day-grid-track"]');
  await expect(track).toBeEnabled();
  await label.scrollIntoViewIfNeeded();
  const labelBounds = await label.boundingBox();
  const trackBounds = await track.boundingBox();
  expect(labelBounds).not.toBeNull();
  expect(trackBounds).not.toBeNull();
  await page.mouse.click(
    trackBounds!.x + trackBounds!.width / 2,
    labelBounds!.y + labelBounds!.height / 2,
  );
}
