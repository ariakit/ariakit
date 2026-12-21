import { describe, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { flushFrames } from "#app/test-utils/browser.ts";

const labels = ["Fruit", "Vegetable", "Berry"];
const linkedLabels = ["Menu", "Dialog"];

for (const label of labels) {
  describe(label, () => {
    // https://github.com/ariakit/ariakit/issues/7616
    test("a prevented close keeps the moved item active", async () => {
      await page.getByRole("combobox", { name: label }).click();
      // Until the popup finishes entering, it stays mounted through a prevented
      // close and can still take its initial focus.
      await expect
        .element(page.getByRole("listbox", { name: label }))
        .toHaveAttribute("data-enter");
      await expect
        .element(page.getByRole("option", { name: `${label} 1` }))
        .toHaveAttribute("data-active-item");

      await userEvent.keyboard("{ArrowDown}");
      await expect
        .element(page.getByRole("option", { name: `${label} 2` }))
        .toHaveAttribute("data-active-item");

      await userEvent.keyboard("{Escape}");
      await expect
        .element(page.getByRole("listbox", { name: label }))
        .toBeVisible();
      // No state tracks a positioning pass that the close could restart. The
      // end of that pass would make the popup take its initial focus again, so
      // cross the frames it needs before the next move.
      await flushFrames();

      await expect
        .element(page.getByRole("option", { name: `${label} 2` }))
        .toHaveAttribute("data-active-item");
      // The next move starts from the item that was active before Escape.
      await userEvent.keyboard("{ArrowDown}");
      await expect
        .element(page.getByRole("option", { name: `${label} 3` }))
        .toHaveAttribute("data-active-item");
    });

    // https://github.com/ariakit/ariakit/issues/7616
    test("a prevented close from the select keeps the moved item active", async () => {
      const select = page.getByRole("combobox", { name: label });
      await select.click();
      // Until the popup finishes entering, it stays mounted through a prevented
      // close and can still take its initial focus.
      await expect
        .element(page.getByRole("listbox", { name: label }))
        .toHaveAttribute("data-enter");
      await userEvent.keyboard("{ArrowDown}");
      await expect
        .element(page.getByRole("option", { name: `${label} 2` }))
        .toHaveAttribute("data-active-item");

      await select.click();
      await expect
        .element(page.getByRole("listbox", { name: label }))
        .toBeVisible();
      // No state tracks a positioning pass that the close could restart. The
      // end of that pass would make the popup take its initial focus again, so
      // cross the frames it needs before checking the active item.
      await flushFrames();
      await expect
        .element(page.getByRole("option", { name: `${label} 2` }))
        .toHaveAttribute("data-active-item");
      await expect
        .element(page.getByText(`${label} closes prevented: 1`))
        .toBeVisible();
    });

    // https://github.com/ariakit/ariakit/issues/7616
    test("a prevented close from an outside click keeps the moved item active", async () => {
      await page.getByRole("combobox", { name: label }).click();
      // Until the popup finishes entering, it stays mounted through a prevented
      // close and can still take its initial focus.
      await expect
        .element(page.getByRole("listbox", { name: label }))
        .toHaveAttribute("data-enter");
      await userEvent.keyboard("{ArrowDown}");
      await expect
        .element(page.getByRole("option", { name: `${label} 2` }))
        .toHaveAttribute("data-active-item");

      // The selects and their popups are in the middle of the page, so its
      // top-right corner is outside them.
      await userEvent.pointer({
        coords: { x: window.innerWidth - 10, y: 10 },
        keys: "[MouseLeft]",
      });
      await expect
        .element(page.getByRole("listbox", { name: label }))
        .toBeVisible();
      // No state tracks a positioning pass that the close could restart. The
      // end of that pass would make the popup take its initial focus again, so
      // cross the frames it needs before checking the active item.
      await flushFrames();
      await expect
        .element(page.getByRole("option", { name: `${label} 2` }))
        .toHaveAttribute("data-active-item");
      await expect
        .element(page.getByText(`${label} closes prevented: 1`))
        .toBeVisible();
    });
  });
}

for (const label of linkedLabels) {
  describe(label, () => {
    // https://github.com/ariakit/ariakit/issues/7621
    test("a prevented close from Enter on an item keeps the search and the active item", async () => {
      await page.getByRole("button", { name: label }).click();
      await expect
        .element(page.getByRole("combobox", { name: `${label} search` }))
        .toHaveFocus();
      await userEvent.keyboard("an");
      await expect
        .element(page.getByRole("option", { name: "Banana" }))
        .toHaveAttribute("data-active-item");

      // Move past the first match, which autoSelect would pick again after a
      // reset.
      await userEvent.keyboard("{ArrowDown}");
      await expect
        .element(page.getByRole("option", { name: "Orange" }))
        .toHaveAttribute("data-active-item");

      await userEvent.keyboard("{Enter}");
      await expect
        .element(page.getByText(`${label} close events: 1`))
        .toBeVisible();
      // The state below must not change. A close that went through would reopen
      // the popup, and the menu would take its initial focus again after a
      // positioning pass that no state tracks. Cross its frames.
      await flushFrames();
      await expect
        .element(page.getByRole("dialog", { name: label }))
        .toBeVisible();
      await expect
        .element(page.getByRole("combobox", { name: `${label} search` }))
        .toHaveValue("an");
      await expect
        .element(page.getByRole("option", { name: "Orange" }))
        .toHaveAttribute("data-active-item");
    });

    // https://github.com/ariakit/ariakit/issues/7621
    test("a prevented close from clicking an item keeps the search and the active item", async () => {
      await page.getByRole("button", { name: label }).click();
      await expect
        .element(page.getByRole("combobox", { name: `${label} search` }))
        .toHaveFocus();
      await userEvent.keyboard("an");
      await expect
        .element(page.getByRole("option", { name: "Banana" }))
        .toHaveAttribute("data-active-item");

      await page.getByRole("option", { name: "Orange" }).click();
      await expect
        .element(page.getByText(`${label} close events: 1`))
        .toBeVisible();
      // The state below must not change. A close that went through would reopen
      // the popup, and the menu would take its initial focus again after a
      // positioning pass that no state tracks. Cross its frames.
      await flushFrames();
      await expect
        .element(page.getByRole("dialog", { name: label }))
        .toBeVisible();
      await expect
        .element(page.getByRole("combobox", { name: `${label} search` }))
        .toHaveValue("an");
      await expect
        .element(page.getByRole("option", { name: "Orange" }))
        .toHaveAttribute("data-active-item");
    });

    // https://github.com/ariakit/ariakit/issues/7621
    test("an allowed close from Enter on an item closes the popup once", async () => {
      await page.getByRole("checkbox", { name: `Keep ${label} open` }).click();
      await page.getByRole("button", { name: label }).click();
      await expect
        .element(page.getByRole("combobox", { name: `${label} search` }))
        .toHaveFocus();
      await userEvent.keyboard("an");
      await userEvent.keyboard("{ArrowDown}");
      await expect
        .element(page.getByRole("option", { name: "Orange" }))
        .toHaveAttribute("data-active-item");

      await userEvent.keyboard("{Enter}");
      await expect
        .element(page.getByRole("dialog", { name: label }))
        .not.toBeInTheDocument();
      await expect
        .element(page.getByText(`${label} close events: 1`))
        .toBeVisible();
    });
  });
}
