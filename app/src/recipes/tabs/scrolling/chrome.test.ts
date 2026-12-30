import { expect, test } from "vitest";
import { commands, page, userEvent } from "vitest/browser";
import { getBox } from "#app/test-utils/browser/ariakit-ui.ts";

test("scrolls the strip to the focused tab", async () => {
  const list = page.getByRole("tablist", { name: "Documentation" });
  const tab = page.getByRole("tab", { name: "Changelog" });
  // A selected folder crosses the bottom of the strip to join its panel, so
  // only the side that the strip scrolls can show whether the tab fits.
  const getHiddenWidth = () => {
    const listBox = getBox(list);
    const tabBox = getBox(tab);
    return tabBox.right - listBox.right;
  };
  await expect.poll(getHiddenWidth).toBeGreaterThan(0);

  await page.getByRole("tab", { name: "Overview" }).click();
  await userEvent.keyboard("{End}");
  await expect.element(tab).toHaveFocus();
  await expect.element(tab).toHaveAttribute("aria-selected", "true");
  await expect.poll(getHiddenWidth).toBeLessThanOrEqual(0);
  await expect
    .element(page.getByRole("tabpanel", { name: "Changelog" }))
    .toMatchTextContent("The Changelog page.");
});

test("scrolls the strip with a button and keeps focus on the tab", async () => {
  await commands.emulateMedia({ reducedMotion: "reduce" });
  const list = page.getByRole("tablist", { name: "Documentation" });
  const selected = page.getByRole("tab", { name: "Overview" });
  await selected.click();
  // The buttons follow the tab list in the Tab order, outside of it.
  await userEvent.tab();
  await expect
    .element(page.getByRole("button", { name: "Next tabs" }))
    .toHaveFocus();
  selected.element().focus();
  await page.getByRole("button", { name: "Next tabs" }).click();
  await expect.poll(() => list.element().scrollLeft).toBeGreaterThan(0);
  await expect.element(selected).toHaveFocus();
  await expect
    .element(page.getByRole("button", { name: "Previous tabs" }))
    .toBeVisible();
});

test("renders the scroll buttons outside the tab list", async () => {
  const list = page.getByRole("tablist", { name: "Documentation" });
  for (const name of ["Previous tabs", "Next tabs"]) {
    const options = { name, includeHidden: true };
    await expect.element(page.getByRole("button", options)).toBeInTheDocument();
    await expect
      .element(list.getByRole("button", options))
      .not.toBeInTheDocument();
  }
});
