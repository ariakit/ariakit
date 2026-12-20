import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";

test("shows the panel of each tab", async () => {
  await expect
    .element(page.getByRole("tabpanel", { name: "Overview" }))
    .toMatchTextContent("June release");
  await page.getByRole("tab", { name: "Activity" }).click();
  await expect
    .element(page.getByRole("tabpanel", { name: "Activity" }))
    .toMatchTextContent("Maya Chen");
  await expect
    .element(page.getByRole("tabpanel", { name: "Overview" }))
    .toHaveLength(0);
});

test("moves between tabs and selects them with the arrow keys", async () => {
  await page.getByRole("tab", { name: "Overview" }).click();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("tab", { name: "Activity" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("tabpanel", { name: "Activity" }))
    .toBeVisible();
  await userEvent.keyboard("{End}");
  await expect
    .element(page.getByRole("tab", { name: "Members" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("tabpanel", { name: "Members" }))
    .toBeVisible();
  await userEvent.keyboard("{ArrowRight}");
  await expect
    .element(page.getByRole("tab", { name: "Overview" }))
    .toHaveFocus();
});

test("hides the separator before a tab while the tab is selected", async () => {
  const members = page.getByRole("tab", { name: "Members" });
  const mark = members.element().previousElementSibling;
  if (!(mark instanceof HTMLElement))
    throw new Error("Missing separator before Members");
  await expect.element(mark).toHaveAttribute("aria-hidden", "true");
  await expect.element(mark).toHaveStyle("opacity: 1");
  await members.click();
  await expect.element(members).toHaveAttribute("aria-selected", "true");
  // The click leaves the pointer on Members, which would also hide the mark, so
  // hover another tab. Overview is no longer selected, so the mark after it
  // shows, and hiding it again on hover crosses its whole transition.
  const overview = page.getByRole("tab", { name: "Overview" });
  const overviewMark = overview.element().nextElementSibling;
  if (!(overviewMark instanceof HTMLElement))
    throw new Error("Missing separator after Overview");
  await expect.element(overviewMark).toHaveStyle("opacity: 1");
  await overview.hover();
  await expect.element(overviewMark).toHaveStyle("opacity: 0");
  await expect.element(mark).toHaveStyle("opacity: 0");
});

test("puts a hidden separator before each tab after the first", async () => {
  expect(
    page.getByRole("tab", { name: "Overview" }).element()
      .previousElementSibling,
  ).toBeNull();
  for (const name of ["Activity", "Members"]) {
    const mark = page
      .getByRole("tab", { name })
      .element().previousElementSibling;
    expect(mark).toHaveAttribute("aria-hidden", "true");
    expect(mark).not.toHaveRole("tab");
  }
  await expect.element(page.getByRole("tab")).toHaveLength(3);
});
