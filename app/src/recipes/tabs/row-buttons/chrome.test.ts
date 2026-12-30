import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("reaches the buttons of the row with the Tab key in reading order", async () => {
  page.getByRole("button", { name: "Outline" }).element().focus();
  await userEvent.tab();
  // The tab list is one stop, on its selected tab.
  await expect.element(page.getByRole("tab", { name: "Brief" })).toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Smaller text" }))
    .toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Larger text" }))
    .toHaveFocus();
});

test("moves between tabs only with the arrow keys", async () => {
  await page.getByRole("tab", { name: "Brief" }).click();
  await userEvent.keyboard("{ArrowLeft}");
  await expect
    .element(page.getByRole("tab", { name: "Feedback" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("tab", { name: "Feedback" }))
    .toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("{ArrowRight}");
  await expect.element(page.getByRole("tab", { name: "Brief" })).toHaveFocus();
});

test("shows the outline without changing the selected tab", async () => {
  await page.getByRole("tab", { name: "Notes" }).click();
  const outline = page.getByRole("button", { name: "Outline" });
  await outline.click();
  await expect.element(outline).toHaveAttribute("aria-expanded", "true");
  await expect.element(page.getByText("Print run")).toBeVisible();
  await expect
    .element(page.getByRole("tab", { name: "Notes" }))
    .toHaveAttribute("aria-selected", "true");
});

test("renders the buttons of the row outside the tab list", async () => {
  const list = page.getByRole("tablist", { name: "Document" });
  await expect.element(page.getByRole("tab")).toHaveLength(3);
  for (const name of ["Outline", "Smaller text", "Larger text"]) {
    await expect
      .element(page.getByRole("button", { name }))
      .toBeInTheDocument();
    await expect
      .element(list.getByRole("button", { name }))
      .not.toBeInTheDocument();
  }
});

test("shows the outline of the selected tab", async () => {
  const outline = page.getByRole("button", { name: "Outline" });
  await expect.element(outline).toHaveAttribute("aria-expanded", "false");
  await expect.element(page.getByText("Audience")).not.toBeVisible();
  await outline.click();
  await expect.element(outline).toHaveAttribute("aria-expanded", "true");
  await expect.element(page.getByText("Audience")).toBeVisible();
  await page.getByRole("tab", { name: "Notes" }).click();
  await expect.element(page.getByText("Paper")).toBeVisible();
  // The press on a button of the row doesn't change the selected tab.
  await expect
    .element(page.getByRole("tab", { name: "Notes" }))
    .toHaveAttribute("aria-selected", "true");
});

test("disables a text size button at its limit and keeps its focus", async () => {
  const larger = page.getByRole("button", { name: "Larger text" });
  await larger.click();
  await expect.element(larger).toHaveAttribute("aria-disabled", "true");
  await expect.element(larger).toHaveFocus();
  await page.getByRole("button", { name: "Smaller text" }).click();
  await expect.element(larger).not.toHaveAttribute("aria-disabled", "true");
});
