import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { hoverOver } from "#app/test-utils/browser/ariakit-ui.ts";
import { hoverPastShowTimeout } from "#app/test-utils/browser/tooltip.ts";

const LONG_NAME = "Roadmap for the second half of the year";
const LONG_TEXT = "Quarterly revenue by region and product line";

test("shows the tooltip after a child component renders text that is cut off", async () => {
  await hoverPastShowTimeout(page.getByRole("link", { name: "Roadmap" }));
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
  await page.getByRole("button", { name: "Rename the document" }).click();
  const link = page.getByRole("link", { name: LONG_NAME });
  await hoverOver(link);
  await expect
    .element(page.getByRole("tooltip", { name: LONG_NAME }))
    .toBeVisible();
  // The short name fits again, so the tooltip turns off.
  await page.getByRole("button", { name: "Rename the document" }).click();
  await hoverPastShowTimeout(page.getByRole("link", { name: "Roadmap" }));
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
});

test("shows the tooltip after a class makes the text wider than its element", async () => {
  // The tooltip repeats the text in a portal after the anchor.
  const text = page.getByText("Quarterly report").first();
  await hoverPastShowTimeout(text);
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
  await page.getByRole("button", { name: "Enlarge the text" }).click();
  await hoverOver(text);
  await expect
    .element(page.getByRole("tooltip", { name: "Quarterly report" }))
    .toBeVisible();
});

test("shows the tooltip after the text leaves the anchor", async () => {
  await hoverPastShowTimeout(page.getByRole("button", { name: "Settings" }));
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
  await page.getByRole("button", { name: "Collapse the sidebar" }).click();
  const settings = page.getByRole("button", { name: "Settings" });
  await hoverOver(settings);
  await expect
    .element(page.getByRole("tooltip", { name: "Settings" }))
    .toBeVisible();
});

test("shows the tooltip while the text is hidden", async () => {
  await hoverPastShowTimeout(
    page.getByRole("button", { name: "Notifications" }),
  );
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
  await page.getByRole("button", { name: "Hide the label" }).click();
  const notifications = page.getByRole("button", { name: "Notifications" });
  await hoverOver(notifications);
  await expect
    .element(page.getByRole("tooltip", { name: "Notifications" }))
    .toBeVisible();
  // The label shows in full again, so the tooltip turns off.
  await page.getByRole("button", { name: "Show the label" }).click();
  await hoverPastShowTimeout(notifications);
  await expect.element(page.getByRole("tooltip")).toHaveLength(0);
});

test("gives static text a tab stop only while it is cut off", async () => {
  page.getByRole("button", { name: "Hide the label" }).element().focus();
  await userEvent.tab();
  // The tooltip repeats the text in a portal after the anchor.
  const text = page.getByText(LONG_TEXT).first();
  await expect.element(text).toHaveFocus();
  await expect
    .element(page.getByRole("tooltip", { name: LONG_TEXT }))
    .toBeVisible();
  await userEvent.tab();
  await expect.element(text).not.toHaveFocus();
  // Glyphs that overflow a tight line don't cut the text off.
  await expect
    .element(page.getByText("Gross margin").first())
    .not.toHaveFocus();
  await expect.element(page.getByText("Revenue").first()).not.toHaveFocus();
});
