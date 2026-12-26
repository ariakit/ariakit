import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

// Safari leaves links out of the Tab order by default.
test("moves focus through the links with no stop on the area", async () => {
  await page.getByRole("button", { name: "Switch project" }).click();
  const links = page.getByRole("dialog").getByRole("link");
  await expect.element(links.first()).toHaveFocus();
  await userEvent.tab();
  await expect.element(links.nth(1)).toHaveFocus();
});

test("scrolls a focused link clear of the fade", async () => {
  await page.getByRole("button", { name: "Switch project" }).click();
  const dialog = page.getByRole("dialog");
  const area = dialog.getByCss("[data-scroller-overflow]");
  const link = dialog.getByRole("link", { name: "Partner directory" });
  await expect.element(dialog.getByRole("link").first()).toHaveFocus();
  link.element().focus();
  const getSpace = () => getBox(area).bottom - getBox(link).bottom;
  await expect.poll(getSpace).toBeGreaterThan(20);
});
