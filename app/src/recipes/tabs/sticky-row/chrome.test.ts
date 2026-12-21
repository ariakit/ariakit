import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { getBoxOffset } from "#app/sandbox/ariakit-ui-glider/browser.test-helper.ts";

// The frame of the sticky row covers the edge of the panels, where their focus
// ring would be, so the Tab key reaches the title, not the panel.
test("moves the focus from the new note button to the title of the note", async () => {
  await page.getByRole("tab", { name: "Workshop" }).click();
  page.getByRole("button", { name: "New note" }).element().focus();
  await userEvent.tab();
  await expect
    .element(
      page
        .getByRole("tabpanel", { name: "Workshop" })
        .getByRole("textbox", { name: "Title" }),
    )
    .toHaveFocus();
});

test("renames the tab of a note with its title", async () => {
  await page
    .getByRole("tabpanel", { name: "Trip" })
    .getByRole("textbox", { name: "Title" })
    .fill("Holiday");
  await expect
    .element(page.getByRole("tab", { name: "Holiday" }))
    .toHaveAttribute("aria-selected", "true");
  // The tab names its panel, so the panel takes the new name too.
  await page
    .getByRole("tabpanel", { name: "Holiday" })
    .getByRole("textbox", { name: "Title" })
    .fill("");
  await expect
    .element(page.getByRole("tab", { name: "Untitled" }))
    .toHaveAttribute("aria-selected", "true");
  await userEvent.keyboard("Holiday");
  await expect
    .element(page.getByRole("tab", { name: "Holiday" }))
    .toHaveAttribute("aria-selected", "true");
});

test("names the action of the sidebar button in its tooltip and keeps the button name", async () => {
  const toggle = page.getByRole("button", { name: "Toggle sidebar" });
  await toggle.hover();
  await expect
    .element(page.getByRole("tooltip", { name: "Open sidebar" }))
    .toBeVisible();
  await toggle.click();
  await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
  await expect
    .element(page.getByRole("tooltip", { name: "Close sidebar" }))
    .toBeVisible();
});

test("shows the name of the new note button in its tooltip", async () => {
  await page.getByRole("button", { name: "New note" }).hover();
  await expect
    .element(page.getByRole("tooltip", { name: "New note" }))
    .toBeVisible();
});

test("reaches the toggle button, the tabs, and the new note button with the Tab key in reading order", async () => {
  page.getByRole("button", { name: "Toggle sidebar" }).element().focus();
  await userEvent.tab();
  await expect.element(page.getByRole("tab", { name: "Trip" })).toHaveFocus();
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "New note" }))
    .toHaveFocus();
});

test("moves a note with the keyboard and keeps the folder of the glider on it", async () => {
  const tab = page.getByRole("tab", { name: "Trip" });
  await tab.click();
  await userEvent.keyboard(
    "{ControlOrMeta>}{Shift>}{ArrowRight}{/Shift}{/ControlOrMeta}",
  );
  await expect
    .poll(() =>
      page
        .getByRole("tab")
        .elements()
        .map((element) => element.textContent),
    )
    .toEqual(["Workshop", "Trip", "Groceries"]);
  await expect.element(tab).toHaveFocus();
  await expect.element(tab).toHaveAttribute("aria-selected", "true");
  await expect.poll(() => getBoxOffset(tab)).toBeLessThan(1);
});

test("opens and closes the sidebar with the toggle button", async () => {
  const toggle = page.getByRole("button", { name: "Toggle sidebar" });
  await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await expect.element(toggle).toHaveAttribute("aria-expanded", "true");
  await toggle.click();
  await expect.element(toggle).toHaveAttribute("aria-expanded", "false");
});

test("renders the buttons outside the tab list", async () => {
  const list = page.getByRole("tablist", { name: "Open notes" });
  await expect.element(page.getByRole("tab")).toHaveLength(3);
  for (const name of ["Toggle sidebar", "New note"]) {
    await expect
      .element(page.getByRole("button", { name }))
      .toBeInTheDocument();
    await expect
      .element(list.getByRole("button", { name }))
      .not.toBeInTheDocument();
  }
});

test("keeps the selected tab when the sidebar opens", async () => {
  await page.getByRole("tab", { name: "Workshop" }).click();
  await page.getByRole("button", { name: "Toggle sidebar" }).click();
  await expect
    .element(page.getByRole("tab", { name: "Workshop" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Workshop" }))
    .toMatchTextContent("Sand the shelf");
});

test("opens a note in a new tab and closes it with Delete", async () => {
  await page.getByRole("button", { name: "New note" }).click();
  await expect.element(page.getByRole("tab")).toHaveLength(4);
  await expect
    .element(page.getByRole("tab", { name: "Note 1" }))
    .toHaveAttribute("aria-selected", "true");
  await expect
    .element(page.getByRole("tabpanel", { name: "Note 1" }))
    .toMatchTextContent("This note is empty.");
  await page.getByRole("tab", { name: "Note 1" }).click();
  await userEvent.keyboard("{Delete}");
  await expect
    .element(page.getByRole("tab", { name: "Note 1" }))
    .not.toBeInTheDocument();
  await expect
    .element(page.getByRole("tab", { name: "Groceries" }))
    .toHaveFocus();
  await expect
    .element(page.getByRole("tab", { name: "Groceries" }))
    .toHaveAttribute("aria-selected", "true");
});
